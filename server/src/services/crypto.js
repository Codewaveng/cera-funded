// Crypto challenge engine: simulated perps that fill on live Hyperliquid mid prices.
// Balances are naira; contracts are priced in USD and converted at config.usdNgn.
import { TradingAccount, Position, Order, Fill } from '../models/index.js'
import { config } from '../config.js'
import { bad } from '../lib/http.js'
import * as hl from './hyperliquid.js'
const { mids, feed, TRADABLE } = hl
import { evaluate } from './risk.js'
import { watDayKey } from '../lib/http.js'

const RATE = () => config.usdNgn
const TAKER = 0.00035
const MAKER = 0.0001
const SLIPPAGE = 0.0002
const MAINT = 0.9 // liquidation when ~90% of margin is lost

const liqPrice = (side, entry, lev) => (side === 'long' ? entry * (1 - MAINT / lev) : entry * (1 + MAINT / lev))
const upnl = (p, mark) => p.qty * (mark - p.entry) * RATE() * (p.side === 'long' ? 1 : -1)
const priceOf = (coin) => {
  const p = mids.get(coin)
  if (!p) throw bad(`No live price for ${coin} right now`)
  return p
}

export async function accountState(acct) {
  const [positions, orders] = await Promise.all([Position.find({ account: acct._id }).lean(), Order.find({ account: acct._id, status: 'open' }).lean()])
  const withMark = positions.map((p) => {
    const mark = mids.get(p.coin) ?? p.entry
    const u = upnl(p, mark)
    return { ...p, mark, upnl: u, roe: (u / p.margin) * 100 }
  })
  const unrealized = withMark.reduce((s, p) => s + p.upnl, 0)
  const usedMargin = positions.reduce((s, p) => s + p.margin, 0) + orders.filter((o) => !o.reduceOnly).reduce((s, o) => s + o.margin, 0)
  const equity = acct.balance + unrealized
  return { positions: withMark, orders, unrealized, usedMargin, equity, available: Math.max(0, equity - usedMargin) }
}

async function bookTrade(acct, { coin, side, qty, price, lev, margin, tp, sl, reduceOnly, feeRate, reason }) {
  const fee = qty * price * RATE() * feeRate
  let realized = 0
  const opp = await Position.findOne({ account: acct._id, coin, side: side === 'long' ? 'short' : 'long' })
  let left = qty
  if (opp) {
    const closeQty = Math.min(opp.qty, qty)
    realized = closeQty * (price - opp.entry) * RATE() * (opp.side === 'long' ? 1 : -1)
    left = qty - closeQty
    if (opp.qty - closeQty <= 1e-9) await Position.deleteOne({ _id: opp._id })
    else await Position.updateOne({ _id: opp._id }, { $set: { qty: opp.qty - closeQty, margin: opp.margin * (1 - closeQty / opp.qty) } })
    await Fill.create({ account: acct._id, coin, action: `Close ${opp.side}`, side: opp.side, entry: opp.entry, openedAt: opp.createdAt, withSl: !!opp.sl, price, qty: closeQty, fee: 0, realized, reason })
  } else if (reduceOnly) {
    throw bad('Reduce only: there is no position to reduce')
  }
  if (left > 1e-9 && !reduceOnly) {
    const m = margin * (left / qty)
    const same = await Position.findOne({ account: acct._id, coin, side })
    if (same) {
      const q = same.qty + left
      const entry = (same.entry * same.qty + price * left) / q
      await Position.updateOne({ _id: same._id }, { $set: { qty: q, entry, margin: same.margin + m, liq: liqPrice(side, entry, same.lev), tp: tp ?? same.tp, sl: sl ?? same.sl } })
    } else {
      await Position.create({ account: acct._id, coin, side, qty: left, entry: price, lev, margin: m, tp, sl, liq: liqPrice(side, price, lev) })
    }
    await Fill.create({ account: acct._id, coin, action: `Open ${side}`, side, entry: price, withSl: !!sl, price, qty: left, fee, realized: -fee, reason })
  }
  await TradingAccount.updateOne({ _id: acct._id }, { $inc: { balance: realized - fee }, $addToSet: { tradingDays: watDayKey() } })
}

export async function placeOrder(acct, o) {
  if (acct.market !== 'crypto') throw bad('This is not a crypto account')
  if (acct.status !== 'active') throw bad(`Account is ${acct.status}`)
  if (!TRADABLE.includes(o.coin) && !mids.has(o.coin)) throw bad(`${o.coin} is not tradable`)
  const maxLev = acct.rules.leverage || 10
  const lev = Math.min(o.lev, ['BTC', 'ETH'].includes(o.coin) ? maxLev : Math.min(5, maxLev))
  const mark = priceOf(o.coin)
  const px = o.type === 'market' ? mark * (1 + (o.side === 'long' ? 1 : -1) * SLIPPAGE) : o.price
  if (!px || px <= 0) throw bad('Enter a price')
  const qty = (o.margin * lev) / RATE() / px
  const st = await accountState(acct)
  if (!o.reduceOnly && o.margin > st.available) throw bad('Not enough available margin')
  const dailyFloor = acct.rules.daily ? acct.dayStartBalance - acct.size * acct.rules.daily : -Infinity // none on current plans
  if (st.equity <= dailyFloor) throw bad('Daily loss limit reached for today')
  if (o.sl) {
    const slLoss = Math.abs(qty * (o.sl - px) * RATE())
    if (st.equity - slLoss < dailyFloor) throw bad('That stop loss would break your daily loss limit')
    if ((o.side === 'long' && o.sl >= px) || (o.side === 'short' && o.sl <= px)) throw bad('Stop loss is on the wrong side of the price')
  }
  if (o.tp && ((o.side === 'long' && o.tp <= px) || (o.side === 'short' && o.tp >= px))) throw bad('Take profit is on the wrong side of the price')

  if (o.type === 'market') {
    await bookTrade(acct, { coin: o.coin, side: o.side, qty, price: px, lev, margin: o.margin, tp: o.tp, sl: o.sl, reduceOnly: o.reduceOnly, feeRate: TAKER, reason: 'Market' })
    return { filled: true, price: px, qty }
  }
  if (o.postOnly && o.type === 'limit' && (o.side === 'long' ? px >= mark : px <= mark)) throw bad('Post only: this order would fill immediately')
  const order = await Order.create({ account: acct._id, coin: o.coin, side: o.side, type: o.type, price: px, qty, margin: o.margin, lev, tp: o.tp, sl: o.sl, reduceOnly: o.reduceOnly })
  return { filled: false, order }
}

export async function closePosition(posId, reason = 'Closed', at) {
  const p = await Position.findOneAndDelete({ _id: posId })
  if (!p) return null
  const price = at ?? priceOf(p.coin)
  const realized = upnl(p, price)
  const fee = p.qty * price * RATE() * TAKER
  await TradingAccount.updateOne({ _id: p.account }, { $inc: { balance: realized - fee } })
  await Fill.create({ account: p.account, coin: p.coin, action: `Close ${p.side}`, side: p.side, entry: p.entry, openedAt: p.createdAt, withSl: !!p.sl, price, qty: p.qty, fee, realized: realized - fee, reason })
  return { realized: realized - fee, price }
}

export async function closeAll(acct, reason = 'Account flattened') {
  await Order.updateMany({ account: acct._id, status: 'open' }, { $set: { status: 'cancelled' } })
  const ps = await Position.find({ account: acct._id })
  for (const p of ps) await closePosition(p._id, reason)
}

/* ---------- engine loop: fills, TP/SL, liquidation, rules ---------- */
let busy = false
// On a real database, never fill, liquidate or breach on the made-up offline prices
const fakePricesOnLiveDb = () => hl.source !== 'hyperliquid' && !!config.mongoUri

async function tick() {
  if (busy || fakePricesOnLiveDb()) return
  busy = true
  try {
    const orders = await Order.find({ status: 'open' })
    for (const o of orders) {
      const m = mids.get(o.coin)
      if (!m) continue
      const hit = o.type === 'limit' ? (o.side === 'long' ? m <= o.price : m >= o.price) : (o.side === 'long' ? m >= o.price : m <= o.price)
      if (!hit) continue
      const claimed = await Order.findOneAndUpdate({ _id: o._id, status: 'open' }, { $set: { status: 'filled', filledAt: new Date() } })
      if (!claimed) continue
      const acct = await TradingAccount.findById(o.account)
      if (!acct || acct.status !== 'active') continue
      try {
        await bookTrade(acct, { coin: o.coin, side: o.side, qty: o.qty, price: o.type === 'limit' ? o.price : m, lev: o.lev, margin: o.margin, tp: o.tp, sl: o.sl, reduceOnly: o.reduceOnly, feeRate: o.type === 'limit' ? MAKER : TAKER, reason: o.type === 'limit' ? 'Limit filled' : 'Stop triggered' })
      } catch (e) { await Order.updateOne({ _id: o._id }, { $set: { status: 'cancelled' } }) }
    }
    const positions = await Position.find({})
    const touched = new Set()
    for (const p of positions) {
      const m = mids.get(p.coin)
      if (!m) continue
      touched.add(String(p.account))
      const L = p.side === 'long'
      if (L ? m <= p.liq : m >= p.liq) await closePosition(p._id, 'Liquidated', p.liq)
      else if (p.tp && (L ? m >= p.tp : m <= p.tp)) await closePosition(p._id, 'Take profit', p.tp)
      else if (p.sl && (L ? m <= p.sl : m >= p.sl)) await closePosition(p._id, 'Stop loss', p.sl)
    }
    for (const id of touched) {
      const acct = await TradingAccount.findById(id)
      if (!acct || acct.status !== 'active') continue
      const st = await accountState(acct)
      await evaluate(acct._id, { equity: st.equity, balance: acct.balance, hasOpen: st.positions.length > 0, closeAll: (a) => closeAll(a, 'Breach') })
    }
  } catch (e) {
    console.error('[crypto] tick failed', e.message)
  } finally { busy = false }
}

export function startCryptoEngine() {
  let last = 0
  feed.on('mids', () => { const now = Date.now(); if (now - last >= 1000) { last = now; tick() } })
  // flat accounts still need the daily rollover and target checks
  setInterval(async () => {
    if (fakePricesOnLiveDb()) return
    try {
      const accts = await TradingAccount.find({ market: 'crypto', status: 'active' })
      for (const a of accts) {
        const open = await Position.countDocuments({ account: a._id })
        if (!open) await evaluate(a._id, { equity: a.balance, balance: a.balance, hasOpen: false })
      }
    } catch (e) { console.warn('[crypto] rollover check skipped:', e.message) }
  }, 60_000)
}
