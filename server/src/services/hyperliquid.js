// Hyperliquid public market data: live mids over websocket, 24h stats, candles and L2 book over REST.
// No keys needed. If Hyperliquid is unreachable (offline dev), we fall back to a simulated random walk.
import { EventEmitter } from 'node:events'
import WebSocket from 'ws'
import { config } from '../config.js'

export const feed = new EventEmitter()
feed.setMaxListeners(100)

export const mids = new Map() // coin -> price (USD)
export const stats = new Map() // coin -> { prevDayPx, dayNtlVlm, funding, openInterest, maxLeverage }
export let source = 'connecting' // 'hyperliquid' | 'simulated'

const SEED = { BTC: 91284.5, ETH: 3412.8, HYPE: 38.52, SOL: 214.66, XRP: 1.1284, BNB: 642.1, DOGE: 0.3921, ADA: 0.7802, AVAX: 41.2, LINK: 18.42, DOT: 7.91, LTC: 88.14, TRX: 0.2134, SUI: 4.12 }

async function info(body) {
  const r = await fetch(config.hyperliquid.http, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`Hyperliquid ${body.type} ${r.status}`)
  return r.json()
}

export async function refreshStats() {
  const [meta, ctxs] = await info({ type: 'metaAndAssetCtxs' })
  meta.universe.forEach((u, i) => {
    const c = ctxs[i]
    if (!c) return
    stats.set(u.name, { prevDayPx: +c.prevDayPx, dayNtlVlm: +c.dayNtlVlm, funding: +c.funding, openInterest: +c.openInterest * +(c.markPx || 0), maxLeverage: u.maxLeverage, markPx: +c.markPx })
    if (!mids.has(u.name) && c.midPx) mids.set(u.name, +c.midPx)
  })
}

export async function candles(coin, interval = '15m', count = 120) {
  const ms = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 }[interval] || 9e5
  if (source !== 'hyperliquid') return simulatedCandles(coin, ms, count)
  const end = Date.now()
  const rows = await info({ type: 'candleSnapshot', req: { coin, interval, startTime: end - ms * count, endTime: end } })
  return rows.map((k) => ({ t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v }))
}

export async function l2Book(coin) {
  if (source !== 'hyperliquid') {
    const p = mids.get(coin) || 1
    const lvl = (dir) => Array.from({ length: 12 }, (_, i) => ({ px: p * (1 + dir * (i + 1) * 0.00012), sz: +(Math.random() * 3).toFixed(3) }))
    return { bids: lvl(-1), asks: lvl(1) }
  }
  const b = await info({ type: 'l2Book', coin })
  const map = (lv) => lv.slice(0, 12).map((x) => ({ px: +x.px, sz: +x.sz, n: x.n }))
  return { bids: map(b.levels[0]), asks: map(b.levels[1]) }
}

/* ---------- live mids ---------- */
let ws, sim, lastMsg = 0
function startSim() {
  if (sim) return
  source = 'simulated'
  for (const [k, v] of Object.entries(SEED)) if (!mids.has(k)) mids.set(k, v)
  sim = setInterval(() => {
    for (const [k, v] of mids) mids.set(k, v * (1 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.0009))
    feed.emit('mids', mids)
  }, 1000)
  console.log('[hyperliquid] unreachable, using simulated prices')
}
function stopSim() { if (sim) { clearInterval(sim); sim = null } }

function connect() {
  ws = new WebSocket(config.hyperliquid.ws)
  ws.on('open', () => {
    ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'allMids' } }))
    console.log('[hyperliquid] websocket connected')
  })
  ws.on('message', (raw) => {
    let m
    try { m = JSON.parse(raw) } catch { return }
    if (m.channel !== 'allMids') return
    lastMsg = Date.now()
    if (source !== 'hyperliquid') { stopSim(); source = 'hyperliquid' }
    for (const [k, v] of Object.entries(m.data.mids)) if (!k.startsWith('@')) mids.set(k, +v)
    feed.emit('mids', mids)
  })
  ws.on('close', () => setTimeout(connect, 3000))
  ws.on('error', () => { /* close handler reconnects */ })
}

export async function startFeed() {
  try { await refreshStats(); source = 'hyperliquid' } catch (e) { console.log('[hyperliquid] stats failed:', e.message) }
  connect()
  setInterval(() => refreshStats().catch(() => {}), 30_000)
  // if no live message within 10s, keep the app usable with simulated prices
  setInterval(() => { if (Date.now() - lastMsg > 10_000) startSim() }, 5_000)
  setTimeout(() => { if (!lastMsg) startSim() }, 10_000)
}

function simulatedCandles(coin, ms, count) {
  let c = mids.get(coin) || SEED[coin] || 1
  const out = []
  const now = Math.floor(Date.now() / ms) * ms
  for (let i = 0; i < count; i++) {
    const o = c / (1 + (Math.random() - 0.48) * 0.004)
    out.unshift({ t: now - i * ms, o, h: Math.max(o, c) * (1 + Math.random() * 0.002), l: Math.min(o, c) * (1 - Math.random() * 0.002), c, v: Math.random() * 100 })
    c = o
  }
  return out
}

export const TRADABLE = ['BTC', 'ETH', 'HYPE', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'AVAX', 'LINK', 'DOT', 'LTC', 'TRX', 'SUI']
export function market(coin) {
  const p = mids.get(coin)
  const s = stats.get(coin) || {}
  return { coin, price: p, change24h: s.prevDayPx ? ((p - s.prevDayPx) / s.prevDayPx) * 100 : 0, volume24h: s.dayNtlVlm || 0, funding: s.funding || 0, openInterest: s.openInterest || 0, maxLeverage: s.maxLeverage || 10 }
}
