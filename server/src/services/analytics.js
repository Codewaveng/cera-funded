// Trader analytics computed from real fills. Nothing here is sample data.
import { Fill, TradingAccount } from '../models/index.js'
import { config } from '../config.js'
import { stats, mids } from './hyperliquid.js'
import { floors } from './risk.js'

const WAT = 3600e3
const watDate = (d) => new Date(new Date(d).getTime() + WAT)
const dayKey = (d) => watDate(d).toISOString().slice(0, 10)
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v))

export async function deskAnalytics(userId) {
  const accounts = await TradingAccount.find({ user: userId })
  const ids = accounts.map((a) => a._id)
  const since = new Date(Date.now() - 90 * 864e5)
  const fills = await Fill.find({ account: { $in: ids }, createdAt: { $gte: since } }).sort({ createdAt: 1 }).lean()
  const closes = fills.filter((f) => f.action?.startsWith('Close'))
  const opens = fills.filter((f) => f.action?.startsWith('Open'))
  const sizeOf = Object.fromEntries(accounts.map((a) => [String(a._id), a.size]))

  // daily realised P&L (WAT days)
  const daily = {}
  for (const f of fills) daily[dayKey(f.createdAt)] = (daily[dayKey(f.createdAt)] || 0) + (f.realized || 0)
  const days = Object.keys(daily)

  // this week Mon to Sun (WAT)
  const now = watDate(Date.now())
  const monday = new Date(now); monday.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7))
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => {
    const k = new Date(monday.getTime() + i * 864e5).toISOString().slice(0, 10)
    return { d, date: k, v: Math.round(daily[k] || 0) }
  })

  const wins = closes.filter((f) => f.realized > 0)
  const losses = closes.filter((f) => f.realized <= 0)
  const avgWin = wins.length ? wins.reduce((s, f) => s + f.realized, 0) / wins.length : 0
  const avgLoss = losses.length ? Math.abs(losses.reduce((s, f) => s + f.realized, 0) / losses.length) : 0
  const winRate = closes.length ? wins.length / closes.length : 0

  // sessions by entry hour in WAT: Asia 00 to 07, London 07 to 13, New York 13 to 22
  const sess = { Asia: [0, 0], London: [0, 0], 'New York': [0, 0] }
  for (const f of closes) {
    const h = watDate(f.openedAt || f.createdAt).getUTCHours()
    const s = h < 7 ? 'Asia' : h < 13 ? 'London' : h < 22 ? 'New York' : 'Asia'
    sess[s][1]++
    if (f.realized > 0) sess[s][0]++
  }
  const sessions = Object.entries(sess).map(([name, [w, n]]) => ({ name, trades: n, winRate: n ? Math.round((w / n) * 100) : null }))

  // behaviour
  const longs = opens.filter((f) => f.side === 'long').length
  const shorts = opens.filter((f) => f.side === 'short').length
  const holds = closes.filter((f) => f.openedAt).map((f) => new Date(f.createdAt) - new Date(f.openedAt))
  const avgHoldMs = holds.length ? holds.reduce((a, b) => a + b, 0) / holds.length : null
  const notional = opens.map((f) => f.qty * f.price * config.usdNgn / (sizeOf[String(f.account)] || 1))
  const byHour = {}
  for (const f of closes) { const h = watDate(f.createdAt).getUTCHours(); byHour[h] = (byHour[h] || 0) + f.realized }
  const bestHour = Object.entries(byHour).sort((a, b) => b[1] - a[1])[0]?.[0]

  // own most traded
  const counts = {}
  for (const f of closes) { counts[f.coin] = counts[f.coin] || { coin: f.coin, trades: 0, pnl: 0 }; counts[f.coin].trades++; counts[f.coin].pnl += f.realized }
  const mine = Object.values(counts).sort((a, b) => b.trades - a.trades).slice(0, 6)

  // score index
  const positive = Object.values(daily).filter((v) => v > 0)
  const totalPos = positive.reduce((a, b) => a + b, 0)
  const bestShare = totalPos ? Math.max(...positive) / totalPos : 1
  const avgSize = accounts.length ? accounts.reduce((s, a) => s + a.size, 0) / accounts.length : 1
  const avgDaily = days.length ? Object.values(daily).reduce((a, b) => a + b, 0) / days.length : 0
  const active = accounts.filter((a) => a.status === 'active')
  const ddRoom = active.length ? Math.min(...active.map((a) => { const f = floors(a); return (a.equity - f.max) / (a.size * a.rules.maxLoss) })) : 1
  const recentDays = days.filter((d) => d >= dayKey(Date.now() - 14 * 864e5)).length
  const factors = [
    { k: 'Consistency', v: Math.round(clamp((1 - bestShare) * 125)) },
    { k: 'Reward', v: Math.round(clamp(avgLoss ? (avgWin / avgLoss) * 50 : wins.length ? 100 : 0)) },
    { k: 'Win rate', v: Math.round(winRate * 100) },
    { k: 'Stop loss', v: Math.round(closes.length ? (closes.filter((f) => f.withSl).length / closes.length) * 100 : 0) },
    { k: 'Return', v: Math.round(clamp(50 + (avgDaily / (avgSize * 0.01)) * 50)) },
    { k: 'Drawdown', v: Math.round(clamp(ddRoom * 100)) },
    { k: 'Activity', v: Math.round(clamp((recentDays / 10) * 100)) },
  ]
  const enough = closes.length >= 3
  return {
    trades: closes.length,
    enough,
    score: enough ? Math.round(factors.reduce((s, f) => s + f.v, 0) / factors.length) : null,
    factors,
    winRate: Math.round(winRate * 100),
    week,
    weekTotal: week.reduce((s, d) => s + d.v, 0),
    sessions,
    bias: {
      long: longs + shorts ? Math.round((longs / (longs + shorts)) * 100) : null,
      short: longs + shorts ? Math.round((shorts / (longs + shorts)) * 100) : null,
      avgHoldMs,
      tradesPerDay: days.length ? +(closes.length / days.length).toFixed(1) : 0,
      avgPositionPct: notional.length ? +(notional.reduce((a, b) => a + b, 0) / notional.length * 100).toFixed(1) : null,
      bestHour: bestHour != null ? `${String(bestHour).padStart(2, '0')}:00 WAT` : null,
    },
    mine,
  }
}

// Global most traded markets by 24h notional volume on Hyperliquid (gold through the PAXG perp)
export function globalTop(limit = 6) {
  const rows = [...stats.entries()]
    .filter(([coin, s]) => s.dayNtlVlm > 0 && !coin.startsWith('@') && !coin.startsWith('k'))
    .map(([coin, s]) => ({ coin, volume24h: s.dayNtlVlm, price: mids.get(coin) ?? s.markPx, change24h: s.prevDayPx ? ((mids.get(coin) ?? s.markPx) - s.prevDayPx) / s.prevDayPx * 100 : 0 }))
    .sort((a, b) => b.volume24h - a.volume24h)
  const top = rows.slice(0, limit)
  const gold = rows.find((r) => r.coin === 'PAXG')
  if (gold && !top.some((r) => r.coin === 'PAXG')) top.push({ ...gold, label: 'XAU (gold)' })
  const max = Math.max(...top.map((r) => r.volume24h), 1)
  return top.map((r) => ({ ...r, label: r.coin === 'PAXG' ? 'XAU (gold)' : r.label || r.coin, share: Math.round((r.volume24h / max) * 100) }))
}
