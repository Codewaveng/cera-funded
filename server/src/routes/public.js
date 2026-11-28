import { Router } from 'express'
import express from 'express'
import { Certificate, Purchase } from '../models/index.js'
import { h, notFound } from '../lib/http.js'
import { MARKET_PLANS, MARKET_INFO, SIZES, quote } from '../services/plans.js'
import { TRADABLE, market, candles, l2Book, source } from '../services/hyperliquid.js'
import { paystackSignatureOk, paystackLive, fulfil } from '../services/provisioning.js'
import { paykassaLive, paykassaConfirm, PAYKASSA_COINS } from '../services/paykassa.js'
import { freeCheckout } from '../services/settings.js'
import { forexAvailability } from '../services/forex.js'
import { config } from '../config.js'

const r = Router()

r.get('/health', (req, res) => res.json({ ok: true, prices: source }))

r.get('/plans', (req, res) => res.json({ sizes: SIZES, markets: MARKET_INFO, plans: MARKET_PLANS }))
// Forex sizes that can be bought right now (each needs a free Exness demo), and whether checkout is free.
r.get('/plans/availability', h(async (req, res) => res.json({
  forex: await forexAvailability(SIZES), freeCheckout: freeCheckout(), usdNgn: config.usdNgn,
  payment: paykassaLive() ? 'paykassa' : paystackLive() ? 'paystack' : 'none',
  coins: paykassaLive() ? Object.entries(PAYKASSA_COINS).map(([key, c]) => ({ key, label: c.label, note: c.note || '' })) : [],
})))
r.get('/quote', (req, res) => {
  const q = quote({ market: req.query.market, model: req.query.model, size: Number(req.query.size), promoCode: req.query.promo })
  if (!q) return res.status(400).json({ error: 'Unknown plan' })
  res.json({ listPrice: q.listPrice, discount: q.discount, total: q.total, promoCode: q.promoCode })
})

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
