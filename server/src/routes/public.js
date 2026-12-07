import { Router } from 'express'
import express from 'express'
import { Certificate, Purchase } from '../models/index.js'
import { h, notFound } from '../lib/http.js'
import { MARKET_PLANS, MARKET_INFO, SIZES, TEST_SIZE, quote, catalogView } from '../services/plans.js'
import { TRADABLE, market, candles, l2Book, source } from '../services/hyperliquid.js'
import { paystackSignatureOk, paystackLive, fulfil } from '../services/provisioning.js'
import { paykassaLive, paykassaConfirm, PAYKASSA_COINS } from '../services/paykassa.js'
import { freeCheckout } from '../services/settings.js'
import { forexAvailability } from '../services/forex.js'
import { alatpayLive, signatureOk as alatSignatureOk, txData, lookup as alatLookup, settle as alatSettle, checkBankOrder } from '../services/alatpay.js'
import { recordClick } from '../services/affiliates.js'
import { promoFor, bannerPromo } from '../services/promos.js'
import rateLimit from 'express-rate-limit'
import { config } from '../config.js'

const r = Router()

r.get('/health', (req, res) => res.json({ ok: true, prices: source }))

r.get('/plans', (req, res) => res.json({ sizes: SIZES, markets: MARKET_INFO, plans: MARKET_PLANS }))
// the admin's catalogue, read by the site before it first draws (src/main.jsx)
r.get('/plans/catalog', h(async (req, res) => { res.set('Cache-Control', 'no-cache'); res.json({ ...catalogView(), promo: await bannerPromo() }) }))
// Forex sizes that can be bought right now (each needs a free Exness demo), and whether checkout is free.
r.get('/plans/availability', h(async (req, res) => res.json({
  forex: await forexAvailability([...SIZES, TEST_SIZE]), freeCheckout: freeCheckout(), usdNgn: config.usdNgn,
  payment: alatpayLive() ? 'alatpay' : paykassaLive() ? 'paykassa' : paystackLive() ? 'paystack' : 'none',
  methods: [...(alatpayLive() ? ['naira'] : []), ...(paykassaLive() ? ['usdt'] : [])],
  coins: paykassaLive() ? Object.entries(PAYKASSA_COINS).map(([key, c]) => ({ key, label: c.label, note: c.note || '' })) : [],
})))
r.get('/quote', h(async (req, res) => {
  const size = Number(req.query.size)
  const promo = req.query.promo ? await promoFor(req.query.promo, size) : null
  const q = quote({ market: req.query.market, model: req.query.model, size }, promo)
  if (!q) return res.status(400).json({ error: 'Unknown plan' })
  res.json({ listPrice: q.listPrice, discount: q.discount, total: q.total, promoCode: q.promoCode, promoError: promo?.reason || null })
}))
// check a discount code before checkout (rate limited so codes can't be guessed in bulk)
r.get('/promo/:code', rateLimit({ windowMs: 10 * 60e3, limit: 40, standardHeaders: true, legacyHeaders: false }), h(async (req, res) => {
  const p = await promoFor(req.params.code, Number(req.query.size) || 0)
  res.json(p.rate ? { valid: true, code: p.code, percent: p.percent } : { valid: false, reason: p.reason || 'That code is not valid.' })
}))

/* ---------- market data (Hyperliquid) ---------- */
r.get('/markets', (req, res) => res.json({ source, markets: TRADABLE.map(market).filter((m) => m.price) }))
r.get('/markets/:coin/candles', h(async (req, res) => {
  res.json({ candles: await candles(req.params.coin.toUpperCase(), String(req.query.interval || '15m'), Math.min(300, Number(req.query.count) || 120)) })
}))
r.get('/markets/:coin/book', h(async (req, res) => res.json(await l2Book(req.params.coin.toUpperCase()))))

/* ---------- certificate verification ---------- */
r.get('/verify/:code', h(async (req, res) => {
  const c = await Certificate.findOne({ code: req.params.code.toUpperCase() }).lean()
  if (!c) throw notFound('No certificate with that ID')
  res.json({ code: c.code, kind: c.kind, title: c.title, amount: c.amount, name: c.displayName, issuedAt: c.createdAt, meta: c.meta || {} })
}))

/* ---------- Paystack webhook (raw body for signature) ---------- */
r.post('/webhooks/paystack', express.raw({ type: '*/*' }), h(async (req, res) => {
  if (!paystackSignatureOk(req.body, req.headers['x-paystack-signature'])) return res.status(401).end()
  const evt = JSON.parse(req.body.toString('utf8'))
  if (evt.event === 'charge.success') {
    const p = await Purchase.findOne({ reference: evt.data.reference })
    if (p) await fulfil(p._id, evt.data.amount / 100)
  }
  res.json({ ok: true })
}))

/* ---------- ALATPay webhook (set as the Webhook URL in the ALATPay dashboard) ---------- */
// Signed with x-signature = base64(HMAC-SHA256(raw body, webhook secret)). Even with a good signature we look the
// transaction up on ALATPay before creating anything, so only ALATPay's own answer can mark an order paid.
r.post('/webhooks/alatpay', express.raw({ type: '*/*', limit: '200kb' }), h(async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('')
  if (!alatSignatureOk(raw, req.headers['x-signature'])) { console.warn('[alatpay] webhook with a bad or missing signature'); return res.status(401).send('Invalid signature') }
  let t
  try { t = txData(JSON.parse(raw.toString('utf8'))) } catch { return res.status(400).send('Bad body') }
  const ref = t?.meta?.reference || (/^CFP/.test(t?.orderId || '') ? t.orderId : '')
  const p = ref ? await Purchase.findOne({ reference: ref, provider: 'alatpay' }) : t?.id ? await Purchase.findOne({ 'payTx.transaction': t.id }) : null
  if (!p) { console.warn('[alatpay] webhook for unknown order', ref || t?.id); return res.send('OK') }
  if (p.status === 'pending' && p.bank?.transactionId) {
    try { await checkBankOrder(p, { force: true }) } catch (e) { console.warn('[alatpay] webhook status', e.message); return res.status(502).send('Retry') }
  } else if (p.status === 'pending' && t?.id) {
    try {
      const out = await alatSettle(p, await alatLookup(t.id))
      if (out.ok) console.log(`[alatpay] ${p.reference} paid`)
      else console.warn(`[alatpay] ${p.reference} NOT fulfilled: ${out.reason}`)
    } catch (e) { console.warn('[alatpay] webhook lookup', e.message); return res.status(502).send('Retry') }
  }
  res.send('OK')
}))

/* ---------- referral link clicks (counted once per browser session by the site) ---------- */
r.post('/ref/click', rateLimit({ windowMs: 60 * 60e3, limit: 30, standardHeaders: true, legacyHeaders: false }), express.json({ limit: '2kb' }), h(async (req, res) => res.json({ ok: await recordClick(String(req.body?.code || '').slice(0, 24)) })))

/* ---------- PayKassa payment notification (set as "Process URL" in the PayKassa merchant settings) ---------- */
// PayKassa POSTs only a private_hash. We ask PayKassa what it refers to, so a forged call can't mark an order paid.
r.post('/webhooks/paykassa', express.urlencoded({ extended: false }), h(async (req, res) => {
  let d
  try { d = await paykassaConfirm(req.body?.private_hash) } catch (e) { console.warn('[paykassa] notification not confirmed:', e.message); return res.status(400).type('text/plain').send('error') }
  const orderId = String(d.order_id || '')
  const p = await Purchase.findOne({ reference: orderId })
  if (!p) { console.warn('[paykassa] payment for unknown order', orderId); return res.type('text/plain').send(`${orderId}|success`) }
  const amount = Number(d.amount) || 0
  await Purchase.updateOne({ _id: p._id }, { $set: { payTx: { transaction: d.transaction, hash: d.hash, amount, currency: d.currency, system: d.system, partial: d.partial, at: new Date() } } })
  const full = p.provider === 'paykassa' && d.partial !== 'yes' && String(d.currency || '').toUpperCase() === p.payCurrency && amount + 0.01 >= p.payAmount
  if (full) { await fulfil(p._id, null); console.log(`[paykassa] ${orderId} paid ${amount} ${d.currency}`) }
  else console.warn(`[paykassa] ${orderId} NOT fulfilled: got ${amount} ${d.currency}${d.partial === 'yes' ? ' (partial)' : ''}, expected ${p.payAmount} ${p.payCurrency}`)
  res.type('text/plain').send(`${orderId}|success`)
}))

export default r
