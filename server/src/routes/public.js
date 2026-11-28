import { Router } from 'express'
import express from 'express'
import { Certificate, Purchase } from '../models/index.js'
import { h, notFound } from '../lib/http.js'
import { MARKET_PLANS, MARKET_INFO, SIZES, quote } from '../services/plans.js'
import { TRADABLE, market, candles, l2Book, source } from '../services/hyperliquid.js'
import { paystackSignatureOk, fulfil } from '../services/provisioning.js'
import { forexAvailability } from '../services/forex.js'
import { config } from '../config.js'

const r = Router()

r.get('/health', (req, res) => res.json({ ok: true, prices: source }))

r.get('/plans', (req, res) => res.json({ sizes: SIZES, markets: MARKET_INFO, plans: MARKET_PLANS }))
// Forex sizes that can be bought right now (each needs a free Exness demo), and whether checkout is free.
r.get('/plans/availability', h(async (req, res) => res.json({ forex: await forexAvailability(SIZES), freeCheckout: config.freeCheckout })))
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

export default r
