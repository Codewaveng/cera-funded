// Demo crypto terminal styled after a Hyperliquid perps desk.
// Prices are simulated locally; orders, positions, TP/SL and liquidations run in the browser for demo.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, Star, ChevronDown, X, Info } from 'lucide-react'
import { Coin } from '../../components/Icons'
import { Link } from 'react-router-dom'
import { naira } from '../../data/plans'
import { get, post as apiPost, del } from '../../lib/api'
import { useApi } from '../../lib/auth'

const RATE = 1550 // ₦ per USD for converting account balance to contract size (demo)
const START_BALANCE = 2500000
const DAILY_LIMIT = 0.04
const MAX_LIMIT = 0.07
const TAKER = 0.00035
const MAKER = 0.0001

const MARKETS = [
  ['BTC', 91284.5, 10, 2.41, 3.2e9], ['ETH', 3412.8, 10, 1.92, 1.6e9], ['HYPE', 38.52, 5, 6.3, 4.1e8], ['SOL', 214.66, 5, 4.1, 7.4e8],
  ['XRP', 1.1284, 5, 3.2, 3.9e8], ['BNB', 642.1, 5, 0.88, 1.2e8], ['DOGE', 0.3921, 5, 5.6, 2.8e8], ['ADA', 0.7802, 5, 2.2, 9.6e7],
  ['AVAX', 41.2, 5, -0.6, 8.8e7], ['LINK', 18.42, 5, 1.4, 7.1e7], ['DOT', 7.91, 5, -1.2, 4.2e7], ['LTC', 88.14, 5, -0.6, 5.3e7],
  ['TRX', 0.2134, 5, 0.4, 3.1e7], ['SUI', 4.12, 5, 1.1, 6.1e7],
]
const BASE = Object.fromEntries(MARKETS.map(([s, p, lev, ch, vol]) => [s, { p, lev, ch, vol }]))
const TFS = [['1m', 1], ['5m', 5], ['15m', 15], ['1h', 60], ['4h', 240], ['1D', 1440]]

const dec = (p) => (p >= 1000 ? 1 : p >= 10 ? 2 : p >= 1 ? 4 : 5)
const fp = (p) => (p == null || isNaN(p) ? '' : Number(p).toLocaleString('en-US', { minimumFractionDigits: dec(p), maximumFractionDigits: dec(p) }))
const pct = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
const compact = (v) => (v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : `$${(v / 1e6).toFixed(1)}M`)
const signedNaira = (v) => `${v >= 0 ? '+' : ''}${naira(Math.round(v))}`
let uid = 1
const id = () => `${Date.now().toString(36)}${uid++}`

function seeded(seed) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280) }
function history(sym, tf, last) {
  const r = seeded(sym.charCodeAt(0) * 31 + tf)
  const vol = 0.0022 * Math.sqrt(tf)
  const out = []
  let c = last
  for (let i = 0; i < 90; i++) {
    const o = c / (1 + (r() - 0.48) * vol * 2)
    const hi = Math.max(o, c) * (1 + r() * vol)
    const lo = Math.min(o, c) * (1 - r() * vol)
    out.unshift({ o, h: hi, l: lo, c, v: 0.3 + r() })
    c = o
  }
  return out
}

function useSize() {
  const ref = useRef(null)
  const [s, setS] = useState({ w: 600, h: 360 })
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setS({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, s]
}

function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback } catch { return fallback } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage unavailable */ } }

/* ---------------- Candle chart ---------------- */
function CandleChart({ candles, price, lines }) {
  const [ref, { w, h }] = useSize()
  const [hover, setHover] = useState(null)
  const axis = 68, padT = 12, volH = h * 0.16
  const plotH = h - padT - volH - 22
  const n = candles.length
  const cw = (w - axis) / n
  const chi = Math.max(...candles.map((c) => c.h)), clo = Math.min(...candles.map((c) => c.l))
  // only lines near the action stretch the scale; far ones (e.g. liquidation) are pinned to the edge
  const near = lines.filter((l) => l.p && l.p < chi * 1.04 && l.p > clo * 0.96)
  const hi = Math.max(chi, ...near.map((l) => l.p)), lo = Math.min(clo, ...near.map((l) => l.p))
  const pad = (hi - lo) * 0.08
  const max = hi + pad, min = lo - pad
  const y = (p) => padT + ((max - p) / (max - min)) * plotH
  const vmax = Math.max(...candles.map((c) => c.v))
  const ticks = Array.from({ length: 6 }, (_, i) => min + ((max - min) * i) / 5)
  const hc = hover != null ? candles[hover] : candles[n - 1]
  return (
    <div ref={ref} className="relative h-full w-full select-none" onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left) / cw); setHover(i >= 0 && i < n ? i : null) }}>
      <div className="pointer-events-none absolute left-3 top-2 z-10 flex gap-3 text-[11px] text-white/50">
        {[['O', hc.o], ['H', hc.h], ['L', hc.l], ['C', hc.c]].map(([k, v]) => <span key={k}>{k} <span className={`num ${hc.c >= hc.o ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{fp(v)}</span></span>)}
      </div>
      <svg width={w} height={h} className="absolute inset-0 block">
        {ticks.map((t) => (
          <g key={t}>
            <line x1="0" x2={w - axis} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.05)" />
            <text x={w - axis + 8} y={y(t) + 4} fontSize="10.5" fill="rgba(255,255,255,.4)" className="num">{fp(t)}</text>
          </g>
        ))}
        {candles.map((c, i) => {
          const x = i * cw + cw / 2
          const up = c.c >= c.o
          const col = up ? '#22c55e' : '#ef4444'
          const bt = y(Math.max(c.o, c.c)), bb = y(Math.min(c.o, c.c))
          return (
            <g key={i} opacity={hover != null && hover !== i ? 0.75 : 1}>
              <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth="1" />
              <rect x={x - cw * 0.34} y={bt} width={Math.max(1, cw * 0.68)} height={Math.max(1, bb - bt)} fill={col} rx="1" />
              <rect x={x - cw * 0.34} y={h - 22 - (c.v / vmax) * volH} width={Math.max(1, cw * 0.68)} height={(c.v / vmax) * volH} fill={col} opacity=".22" />
            </g>
          )
        })}
        {lines.map((l) => {
          if (!l.p) return null
          const off = l.p > max ? 'up' : l.p < min ? 'down' : null
          const yy = off === 'up' ? padT + 10 : off === 'down' ? padT + plotH - 10 : y(l.p)
          const label = off ? `${l.label} ${off === 'up' ? '↑' : '↓'} ${fp(l.p)}` : l.label
          return (
            <g key={l.k} opacity={off ? 0.85 : 1}>
              {!off && <line x1="0" x2={w - axis} y1={yy} y2={yy} stroke={l.c} strokeDasharray="4 4" strokeWidth="1" />}
              <rect x="6" y={yy - 9} width={label.length * 6.2 + 12} height="18" rx="4" fill={l.c} />
              <text x="12" y={yy + 4} fontSize="10.5" fontWeight="700" fill="#03100a">{label}</text>
            </g>
          )
        })}
        <line x1="0" x2={w - axis} y1={y(price)} y2={y(price)} stroke="#97fce4" strokeWidth="1" opacity=".7" />
        <rect x={w - axis + 2} y={y(price) - 10} width={axis - 4} height="20" rx="4" fill="#97fce4" />
        <text x={w - axis + 8} y={y(price) + 4} fontSize="11" fontWeight="700" fill="#03100a" className="num">{fp(price)}</text>
        {hover != null && <line x1={hover * cw + cw / 2} x2={hover * cw + cw / 2} y1={padT} y2={h - 22} stroke="rgba(255,255,255,.18)" strokeDasharray="3 3" />}
      </svg>
    </div>
  )
}

/* ---------------- Market search ---------------- */
function MarketPicker({ sym, setSym, prices, favs, setFavs }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('all')
  const rows = MARKETS.map(([s]) => s)
    .filter((s) => s.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((s) => tab !== 'fav' || favs.includes(s))
    .sort((a, b) => (tab === 'gain' ? prices[b].ch - prices[a].ch : BASE[b].vol - BASE[a].vol))
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-white/[.06]">
        <Coin sym={sym.toLowerCase()} size={28} />
        <span className="text-left">
          <span className="flex items-center gap-1.5 text-[16px] font-black">{sym}<span className="text-white/40">/USD</span><span className="rounded bg-[#97fce4]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#97fce4]">{BASE[sym].lev}x</span></span>
          <span className="block text-[11px] text-white/40">Perpetual · Hyperliquid</span>
        </span>
        <ChevronDown size={16} className={`text-white/50 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}
              className="absolute left-0 top-full z-40 mt-2 w-[min(92vw,460px)] overflow-hidden rounded-2xl border border-white/10 bg-[#0b1813] shadow-2xl">
              <div className="flex items-center gap-2 border-b border-white/10 px-3">
                <Search size={16} className="text-white/40" />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search coins" className="h-12 flex-1 bg-transparent text-[14px] text-white placeholder:text-white/30 focus:outline-none" />
                {q && <button onClick={() => setQ('')} className="text-white/40 hover:text-white"><X size={15} /></button>}
              </div>
              <div className="flex gap-1 border-b border-white/10 px-2 py-2 text-[12px] font-bold">
                {[['all', 'All perps'], ['fav', 'Favourites'], ['gain', 'Top gainers']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-2.5 py-1 ${tab === k ? 'bg-white/10 text-white' : 'text-white/45 hover:text-white'}`}>{l}</button>)}
              </div>
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-4 py-2 text-[11px] text-white/35"><span>Market</span><span className="text-right">Price</span><span className="w-16 text-right">24h</span><span className="hidden w-16 text-right sm:block">Volume</span></div>
              <div className="max-h-[340px] overflow-y-auto pb-1">
                {rows.map((s) => (
                  <div key={s} className={`grid cursor-pointer grid-cols-[1fr_auto_auto_auto] items-center gap-x-4 px-4 py-2.5 text-[13px] hover:bg-white/[.05] ${s === sym ? 'bg-white/[.04]' : ''}`} onClick={() => { setSym(s); setOpen(false); setQ('') }}>
                    <span className="flex items-center gap-2.5">
                      <button onClick={(e) => { e.stopPropagation(); setFavs(favs.includes(s) ? favs.filter((x) => x !== s) : [...favs, s]) }} aria-label="Favourite"><Star size={14} className={favs.includes(s) ? 'fill-[#facc15] text-[#facc15]' : 'text-white/25'} /></button>
                      <Coin sym={s.toLowerCase()} size={20} /><span className="font-bold">{s}</span><span className="text-[10.5px] text-white/35">{BASE[s].lev}x</span>
                    </span>
                    <span className="num text-right">{fp(prices[s].p)}</span>
                    <span className={`num w-16 text-right ${prices[s].ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{pct(prices[s].ch)}</span>
                    <span className="num hidden w-16 text-right text-white/45 sm:block">{compact(BASE[s].vol)}</span>
                  </div>
                ))}
                {!rows.length && <div className="px-4 py-10 text-center text-[13px] text-white/40">No coins match “{q}”.</div>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ---------------- Inputs ---------------- */
function NumField({ label, value, onChange, suffix, right }) {
  return (
    <label className="block">
      <span className="flex justify-between text-[11.5px] text-white/45"><span>{label}</span>{right}</span>
      <div className="mt-1 flex h-10 items-center rounded-lg border border-white/10 bg-white/[.03] px-3 focus-within:border-[#97fce4]/60">
        <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} className="num min-w-0 flex-1 bg-transparent text-[14px] text-white focus:outline-none" placeholder="0" />
        {suffix && <span className="ml-2 text-[12px] text-white/40">{suffix}</span>}
      </div>
    </label>
  )
}
const Check = ({ on, set, children }) => (
  <button type="button" onClick={() => set(!on)} className="flex items-center gap-2 text-[12.5px] text-white/70">
    <span className={`grid h-4 w-4 place-items-center rounded border ${on ? 'border-[#97fce4] bg-[#97fce4] text-ink' : 'border-white/25'}`}>{on && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5l2 2 4-4" stroke="currentColor" strokeWidth="1.8" fill="none" /></svg>}</span>{children}
  </button>
)

/* ---------------- Terminal ---------------- */
const TF_API = { 1: '1m', 5: '5m', 15: '15m', 60: '1h', 240: '4h', 1440: '1d' }

export default function CryptoTerminal() {
  const [sym, setSym] = useState(() => load('cera.term.sym', 'BTC'))
  const [favs, setFavs] = useState(() => load('cera.term.favs', ['BTC', 'ETH', 'HYPE']))
  const [tf, setTf] = useState(15)
  const [prices, setPrices] = useState(() => Object.fromEntries(MARKETS.map(([s, p, , ch]) => [s, { p, ch, hi: p, lo: p, prev: p / (1 + ch / 100) }])))
  const [feedLive, setFeedLive] = useState(false)
  const [candles, setCandles] = useState(() => history(sym, tf, BASE[sym].p))
  const [trades, setTrades] = useState([])
  const [bookData, setBookData] = useState(null)
  const [toast, setToast] = useState(null)

  // accounts and server state
  const { data: acctList } = useApi('/accounts', { poll: 15000 })
  const cryptoAccts = (acctList?.accounts || []).filter((a) => a.market === 'crypto')
  const [acctCode, setAcctCode] = useState(() => load('cera.term.acct', ''))
  const acct = cryptoAccts.find((a) => a.code === acctCode) || cryptoAccts.find((a) => a.status === 'active') || cryptoAccts[0]
  const [st, setSt] = useState(null)

  // order form
  const [side, setSide] = useState('buy')
  const [type, setType] = useState('market')
  const [lev, setLev] = useState(5)
  const [px, setPx] = useState('')
  const [sizeN, setSizeN] = useState('250000')
  const [tpsl, setTpsl] = useState(false)
  const [tp, setTp] = useState('')
  const [sl, setSl] = useState('')
  const [reduce, setReduce] = useState(false)
  const [post, setPost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [bottom, setBottom] = useState('pos')
  const [bookTab, setBookTab] = useState('book')

  const price = prices[sym]?.p ?? BASE[sym].p
  const pricesRef = useRef(prices)
  pricesRef.current = prices
  const tfRef = useRef(tf)
  tfRef.current = tf

  useEffect(() => save('cera.term.sym', sym), [sym])
  useEffect(() => save('cera.term.favs', favs), [favs])
  useEffect(() => { if (acct) save('cera.term.acct', acct.code) }, [acct?.code])

  const flash = (msg, tone = 'ok') => { setToast({ msg, tone, k: id() }); setTimeout(() => setToast(null), 2800) }

  // 24h stats from the API, then live mids over the websocket
  useEffect(() => {
    get('/markets').then(({ markets }) => {
      setPrices((prev) => {
        const next = { ...prev }
        for (const m of markets) {
          if (BASE[m.coin]) BASE[m.coin].vol = m.volume24h || BASE[m.coin].vol
          next[m.coin] = { p: m.price, ch: m.change24h, hi: m.price, lo: m.price, prev: m.price / (1 + m.change24h / 100) }
        }
        return next
      })
    }).catch(() => {})
    let ws, closed = false
    const open = () => {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.type !== 'mids') return
        setFeedLive(m.source === 'hyperliquid')
        setPrices((prev) => {
          const next = { ...prev }
          for (const [s, v] of Object.entries(prev)) {
            const p = m.mids[s]
            if (!p) continue
            next[s] = { ...v, p, ch: v.prev ? ((p - v.prev) / v.prev) * 100 : v.ch, hi: Math.max(v.hi, p), lo: Math.min(v.lo, p) }
          }
          return next
        })
      }
      ws.onclose = () => { if (!closed) setTimeout(open, 2000) }
    }
    open()
    return () => { closed = true; ws?.close() }
  }, [])

  // candles from Hyperliquid for the selected coin and timeframe
  useEffect(() => {
    let alive = true
    setPx(''); setTp(''); setSl(''); setLev((l) => Math.min(l, BASE[sym].lev))
    get(`/markets/${sym}/candles?interval=${TF_API[tf]}&count=90`).then(({ candles: cs }) => { if (alive && cs?.length) setCandles(cs) }).catch(() => {})
    return () => { alive = false }
  }, [sym, tf])

  // live last candle + tape from mids
  useEffect(() => {
    const p = price
    setCandles((cs) => {
      if (!cs.length) return cs
      const last = cs[cs.length - 1]
      const span = tfRef.current * 60000
      if (last.t && Date.now() >= last.t + span) return [...cs.slice(1), { t: last.t + span, o: last.c, h: Math.max(last.c, p), l: Math.min(last.c, p), c: p, v: 0 }]
      return [...cs.slice(0, -1), { ...last, c: p, h: Math.max(last.h, p), l: Math.min(last.l, p) }]
    })
    setTrades((tr) => [{ k: id(), p, q: +(Math.random() * 2).toFixed(3), buy: tr[0] ? p >= tr[0].p : true, t: new Date().toLocaleTimeString('en-GB') }, ...tr].slice(0, 24))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [price])

  // L2 book from Hyperliquid
  useEffect(() => {
    let alive = true
    const load = () => get(`/markets/${sym}/book`).then((b) => alive && setBookData(b)).catch(() => {})
    load()
    const t = setInterval(load, 2000)
    return () => { alive = false; clearInterval(t) }
  }, [sym])

  // account state from the API
  const refresh = async () => { if (acct) try { setSt(await get(`/accounts/${acct.code}/trading`)) } catch { /* keep last */ } }
  useEffect(() => {
    setSt(null)
    if (!acct) return
    refresh()
    const t = setInterval(refresh, 1500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acct?.code])

  // map server shapes to the UI
  const positions = (st?.positions || []).map((p) => ({ ...p, id: p._id, sym: p.coin }))
  const orders = (st?.orders || []).map((o) => ({ ...o, id: o._id, sym: o.coin, reduce: o.reduceOnly, created: new Date(o.createdAt).toLocaleTimeString('en-GB') }))
  const fills = (st?.fills || []).map((f) => ({ id: f._id, sym: f.coin, side: f.action, price: f.price, qty: f.qty, pnl: f.realized, reason: f.reason, t: new Date(f.createdAt).toLocaleTimeString('en-GB') }))
  const A = st?.account
  const balance = A?.balance ?? acct?.balance ?? 0
  const markOf = (s) => prices[s]?.p
  const upnl = (pos) => pos.qty * ((markOf(pos.sym) ?? pos.entry) - pos.entry) * RATE * (pos.side === 'long' ? 1 : -1)
  const totalU = positions.reduce((s, p) => s + upnl(p), 0)
  const usedMargin = st?.usedMargin ?? 0
  const equity = balance + totalU
  const available = Math.max(0, equity - usedMargin)
  // Risk meter: the daily limit on older plans, otherwise the 20% trailing drawdown (current plans have no daily limit).
  const hasDaily = Boolean(A?.rules?.daily)
  const riskLabel = hasDaily ? 'Daily loss' : 'Drawdown'
  const dailyFloor = A ? (hasDaily ? A.floors.daily : Math.max(A.floors.max, Math.max(A.highWater || 0, A.size, equity) - A.size * A.rules.maxLoss)) : 0
  const dailyPct = A ? (hasDaily ? A.rules.daily : A.rules.maxLoss) * 100 : 20
  const dailyUsed = A ? Math.max(0, Math.min(1, hasDaily ? (A.dayStartBalance - equity) / (A.size * A.rules.daily) : (Math.max(A.highWater || 0, A.size, equity) - equity) / (A.size * A.rules.maxLoss))) : 0
  const tradable = acct?.status === 'active'

  const act = async (fn, okMsg) => {
    try { const r = await fn(); if (okMsg) flash(typeof okMsg === 'function' ? okMsg(r) : okMsg); await refresh(); return r } catch (e) { flash(e.message, 'bad') }
  }
  const closePos = (p) => act(() => apiPost(`/accounts/${acct.code}/positions/${p.id}/close`), (r) => `${p.sym} ${p.side} closed ${signedNaira(r.realized)}`)
  const cancelOrder = (o) => act(() => del(`/accounts/${acct.code}/orders/${o.id}`), 'Order cancelled')
  const closeAllPos = () => act(() => apiPost(`/accounts/${acct.code}/close-all`), 'All positions closed')

  // order preview
  const notional = (+sizeN || 0) * lev
  const execPx = type === 'market' ? price : +px || price
  const qty = notional / RATE / execPx
  const margin = +sizeN || 0
  const fee = notional * (type === 'limit' ? MAKER : TAKER)
  const long = side === 'buy'
  const estLiq = long ? execPx * (1 - 0.9 / lev) : execPx * (1 + 0.9 / lev)
  const tpPct = tp ? ((+tp - execPx) / execPx) * 100 * (long ? 1 : -1) * lev : null
  const slPct = sl ? ((+sl - execPx) / execPx) * 100 * (long ? 1 : -1) * lev : null
  const slLoss = sl ? Math.abs(qty * (+sl - execPx) * RATE) : null
  const dailyRoom = Math.max(0, equity - dailyFloor)
  const blocked = !acct ? 'No crypto account' : !tradable ? `Account ${acct.status}` : busy ? 'Sending' : margin <= 0 ? 'Enter a size' : margin > available && !reduce ? 'Not enough margin' : slLoss && slLoss > dailyRoom ? `Stop loss would break your ${hasDaily ? 'daily limit' : 'drawdown floor'}` : (type !== 'market' && !(+px)) ? 'Enter a price' : null

  const submit = async () => {
    if (blocked) return flash(blocked, 'bad')
    setBusy(true)
    await act(() => apiPost(`/accounts/${acct.code}/orders`, { coin: sym, side: long ? 'long' : 'short', type, margin, lev, price: type === 'market' ? undefined : +px, tp: tpsl && +tp ? +tp : undefined, sl: tpsl && +sl ? +sl : undefined, reduceOnly: reduce, postOnly: post }),
      (r) => (r.filled ? `${long ? 'Long' : 'Short'} ${r.qty.toFixed(4)} ${sym} filled at ${fp(r.price)}` : `${type === 'limit' ? 'Limit' : 'Stop'} order placed at ${fp(+px)}`))
    setBusy(false)
  }
  const setPctSize = (f) => setSizeN(String(Math.floor(available * f)))
  const presetTp = (p) => setTp(fp(execPx * (1 + ((long ? 1 : -1) * p) / 100 / lev)).replace(/,/g, ''))
  const presetSl = (p) => setSl(fp(execPx * (1 - ((long ? 1 : -1) * p) / 100 / lev)).replace(/,/g, ''))

  const book = useMemo(() => {
    if (!bookData?.asks?.length) return { asks: [], bids: [], max: 1, spread: 0 }
    let ca = 0, cb = 0
    const asks = bookData.asks.slice(0, 11).map((x) => ({ p: x.px, q: +x.sz.toFixed(3), t: (ca += x.sz) })).reverse()
    const bids = bookData.bids.slice(0, 11).map((x) => ({ p: x.px, q: +x.sz.toFixed(3), t: (cb += x.sz) }))
    return { asks, bids, max: Math.max(ca, cb), spread: bookData.asks[0].px - bookData.bids[0].px }
  }, [bookData])

  if (acctList && !cryptoAccts.length) {
    return (
      <div className="grid place-items-center rounded-[22px] bg-[#06100c] px-6 py-20 text-center text-white">
        <img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-14 w-14" />
        <h3 className="mt-5 text-[24px] font-black">No crypto account yet</h3>
        <p className="mt-2 max-w-sm text-white/55">Buy a crypto challenge to trade Hyperliquid perps here with live prices.</p>
        <Link to="/dashboard/new-challenge?market=crypto" className="btn btn-md btn-lime mt-6 font-bold">Buy crypto challenge</Link>
      </div>
    )
  }

  const lines = [
    ...positions.filter((p) => p.sym === sym).flatMap((p) => [
      { k: p.id + 'e', p: p.entry, c: p.side === 'long' ? '#22c55e' : '#ef4444', label: `${p.side === 'long' ? 'Long' : 'Short'} ${p.qty.toFixed(3)}` },
      p.tp && { k: p.id + 't', p: p.tp, c: '#97fce4', label: 'TP' },
      p.sl && { k: p.id + 's', p: p.sl, c: '#fb923c', label: 'SL' },
      { k: p.id + 'l', p: p.liq, c: '#f43f5e', label: 'Liq' },
    ].filter(Boolean)),
    ...orders.filter((o) => o.sym === sym).map((o) => ({ k: o.id, p: o.price, c: '#facc15', label: `${o.type === 'limit' ? 'Limit' : 'Stop'} ${o.side}` })),
  ]
  const ch = prices[sym].ch

  return (
    <div className="overflow-hidden rounded-[22px] border border-white/[.06] bg-[#06100c] text-white shadow-2xl">
      {/* account strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/[.06] bg-[#081510] px-4 py-2.5 text-[12px]">
        <span className="flex items-center gap-2 font-bold"><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-4 w-4" /><select value={acct?.code || ''} onChange={(e) => setAcctCode(e.target.value)} className="rounded-md bg-white/[.06] px-2 py-1 text-[12px] font-bold text-white focus:outline-none">{cryptoAccts.map((a) => <option key={a.code} value={a.code} className="bg-[#0b1813]">{a.code} · {a.model === 'two-step' ? '2 Step' : a.model === 'one-step' ? '1 Step' : 'Instant'} ₦{(a.size / 1e6).toFixed(1)}M · {a.status}</option>)}</select></span>
        <span className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10.5px] font-bold ${feedLive ? 'bg-[#97fce4]/15 text-[#97fce4]' : 'bg-amber-400/15 text-amber-300'}`}><span className={`h-1.5 w-1.5 rounded-full ${feedLive ? 'animate-pulseDot bg-[#97fce4]' : 'bg-amber-300'}`} />{feedLive ? 'LIVE HYPERLIQUID' : 'CONNECTING'}</span>
        {[['Balance', naira(Math.round(balance))], ['Equity', naira(Math.round(equity))], ['Unrealised', signedNaira(totalU), totalU >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'], ['Available', naira(Math.round(available))]].map(([k, v, c]) => (
          <span key={k}><span className="text-white/40">{k} </span><span className={`num font-bold ${c || ''}`}>{v}</span></span>
        ))}
        <span className="flex items-center gap-2"><span className="text-white/40">{riskLabel}</span><span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-gradient-to-r from-amber-300 to-red-500" style={{ width: `${dailyUsed * 100}%` }} /></span><span className="num text-white/60">{(dailyUsed * dailyPct).toFixed(2)}% of {dailyPct}%</span></span>
      </div>

      {/* market header */}
      <div className="flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-white/[.06] px-3 py-2">
        <MarketPicker sym={sym} setSym={setSym} prices={prices} favs={favs} setFavs={setFavs} />
        <div>
          <div className={`num text-[20px] font-black ${ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{fp(price)}</div>
          <div className="num text-[11px] text-white/40">≈ {naira(Math.round(price * RATE))}</div>
        </div>
        {[['24h change', pct(ch), ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'], ['24h high', fp(prices[sym].hi)], ['24h low', fp(prices[sym].lo)], ['24h volume', compact(BASE[sym].vol)], ['Open interest', compact(BASE[sym].vol * 0.42)], ['Funding / 1h', '0.0013%', 'text-[#97fce4]']].map(([k, v, c]) => (
          <div key={k} className="hidden md:block"><div className="text-[10.5px] text-white/40">{k}</div><div className={`num text-[12.5px] font-bold ${c || ''}`}>{v}</div></div>
        ))}
        <div className="ml-auto hidden gap-1 lg:flex">
          {favs.filter((f) => f !== sym).slice(0, 4).map((f) => (
            <button key={f} onClick={() => setSym(f)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] hover:bg-white/[.06]"><Coin sym={f.toLowerCase()} size={14} /><span className="font-bold">{f}</span><span className={`num ${prices[f].ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{pct(prices[f].ch)}</span></button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_230px_300px]">
        {/* chart */}
        <div className="min-w-0 border-white/[.06] lg:border-r">
          <div className="flex items-center gap-1 border-b border-white/[.06] px-3 py-1.5 text-[12px]">
            {TFS.map(([l, v]) => <button key={l} onClick={() => setTf(v)} className={`rounded-md px-2 py-1 font-bold ${tf === v ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white'}`}>{l}</button>)}
            <span className="ml-auto hidden text-[11px] text-white/30 sm:block">{feedLive ? 'Hyperliquid candles · live' : 'Connecting to Hyperliquid'}</span>
          </div>
          <div className="h-[420px] p-1"><CandleChart candles={candles} price={price} lines={lines} /></div>
        </div>

        {/* book / trades */}
        <div className="hidden border-white/[.06] text-[11.5px] xl:block xl:border-r">
          <div className="flex border-b border-white/[.06]">
            {[['book', 'Order book'], ['trades', 'Trades']].map(([k, l]) => <button key={k} onClick={() => setBookTab(k)} className={`flex-1 py-2.5 text-[12px] font-bold ${bookTab === k ? 'border-b-2 border-[#97fce4] text-white' : 'text-white/40'}`}>{l}</button>)}
          </div>
          {bookTab === 'book' ? (
            <div className="px-2 py-1">
              <div className="grid grid-cols-3 py-1 text-white/35"><span>Price</span><span className="text-right">Size</span><span className="text-right">Total</span></div>
              {book.asks.map((x) => (
                <button key={x.p} onClick={() => { setType('limit'); setPx(fp(x.p).replace(/,/g, '')) }} className="relative grid w-full grid-cols-3 py-[2.5px] hover:bg-white/[.04]">
                  <span className="absolute inset-y-0 right-0 bg-red-500/[.12]" style={{ width: `${(x.t / book.max) * 100}%` }} />
                  <span className="num relative text-left text-[#f87171]">{fp(x.p)}</span><span className="num relative text-right">{x.q}</span><span className="num relative text-right text-white/50">{x.t.toFixed(2)}</span>
                </button>
              ))}
              <div className="my-1 flex items-center justify-between border-y border-white/[.06] px-1 py-1.5">
                <span className={`num text-[14px] font-black ${ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{fp(price)}</span>
                <span className="num text-white/40">Spread {fp(book.spread)}</span>
              </div>
              {book.bids.map((x) => (
                <button key={x.p} onClick={() => { setType('limit'); setPx(fp(x.p).replace(/,/g, '')) }} className="relative grid w-full grid-cols-3 py-[2.5px] hover:bg-white/[.04]">
                  <span className="absolute inset-y-0 right-0 bg-green-500/[.12]" style={{ width: `${(x.t / book.max) * 100}%` }} />
                  <span className="num relative text-left text-[#4ade80]">{fp(x.p)}</span><span className="num relative text-right">{x.q}</span><span className="num relative text-right text-white/50">{x.t.toFixed(2)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="px-2 py-1">
              <div className="grid grid-cols-3 py-1 text-white/35"><span>Price</span><span className="text-right">Size</span><span className="text-right">Time</span></div>
              {trades.map((t) => <div key={t.k} className="grid grid-cols-3 py-[3px]"><span className={`num ${t.buy ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{fp(t.p)}</span><span className="num text-right">{t.q}</span><span className="num text-right text-white/40">{t.t}</span></div>)}
            </div>
          )}
        </div>

        {/* order form */}
        <div className="min-w-0 space-y-3 border-t border-white/[.06] p-4 lg:border-t-0">
          <div className="flex gap-2 text-[12px]">
            <span className="rounded-lg bg-white/[.06] px-3 py-1.5 font-bold">Cross</span>
            <div className="flex flex-1 items-center justify-between rounded-lg bg-white/[.06] px-3 py-1.5"><span className="text-white/45">Leverage</span><span className="num font-black text-[#97fce4]">{lev}x</span></div>
          </div>
          <input type="range" min="1" max={BASE[sym].lev} value={lev} onChange={(e) => setLev(+e.target.value)} className="w-full accent-[#97fce4]" aria-label="Leverage" />
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[.05] p-1">
            {[['buy', 'Buy / Long'], ['sell', 'Sell / Short']].map(([k, l]) => <button key={k} onClick={() => setSide(k)} className={`rounded-lg py-2 text-[13.5px] font-black transition ${side === k ? (k === 'buy' ? 'bg-[#22c55e] text-[#03100a]' : 'bg-[#ef4444] text-white') : 'text-white/45'}`}>{l}</button>)}
          </div>
          <div className="flex gap-4 border-b border-white/[.06] text-[13px] font-bold">
            {[['market', 'Market'], ['limit', 'Limit'], ['stop', 'Stop market']].map(([k, l]) => <button key={k} onClick={() => setType(k)} className={`pb-2 ${type === k ? 'border-b-2 border-[#97fce4] text-white' : 'text-white/40'}`}>{l}</button>)}
          </div>
          {type !== 'market' && <NumField label={type === 'limit' ? 'Limit price' : 'Trigger price'} value={px} onChange={setPx} suffix="USD" right={<button onClick={() => setPx(fp(price).replace(/,/g, ''))} className="font-bold text-[#97fce4]">Mid</button>} />}
          <NumField label="Margin" value={sizeN} onChange={setSizeN} suffix="₦" right={<span className="num">Avail {naira(Math.round(available))}</span>} />
          <div className="grid grid-cols-4 gap-1.5">
            {[0.1, 0.25, 0.5, 1].map((f) => <button key={f} onClick={() => setPctSize(f)} className="rounded-md bg-white/[.05] py-1 text-[11.5px] font-bold text-white/60 hover:bg-white/10 hover:text-white">{f * 100}%</button>)}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Check on={tpsl} set={setTpsl}>TP / SL</Check>
            <Check on={reduce} set={setReduce}>Reduce only</Check>
            {type === 'limit' && <Check on={post} set={setPost}>Post only</Check>}
          </div>
          <AnimatePresence initial={false}>
            {tpsl && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-2 overflow-hidden">
                <NumField label="Take profit" value={tp} onChange={setTp} suffix="USD" right={tpPct != null && <span className="num text-[#4ade80]">{pct(tpPct)}</span>} />
                <div className="flex gap-1.5">{[10, 25, 50, 100].map((p) => <button key={p} onClick={() => presetTp(p)} className="flex-1 rounded-md bg-[#22c55e]/10 py-1 text-[11px] font-bold text-[#4ade80]">+{p}%</button>)}</div>
                <NumField label="Stop loss" value={sl} onChange={setSl} suffix="USD" right={slPct != null && <span className="num text-[#f87171]">{pct(slPct)}</span>} />
                <div className="flex gap-1.5">{[10, 25, 50, 75].map((p) => <button key={p} onClick={() => presetSl(p)} className="flex-1 rounded-md bg-[#ef4444]/10 py-1 text-[11px] font-bold text-[#f87171]">{p}%</button>)}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="space-y-1.5 rounded-xl bg-white/[.03] p-3 text-[12px]">
            {[['Order value', naira(Math.round(notional))], ['Size', `${qty ? qty.toFixed(dec(execPx) > 2 ? 2 : 5) : '0'} ${sym}`], ['Est. liquidation', fp(estLiq)], ['Fee', naira(Math.round(fee))], [hasDaily ? 'Daily loss room' : 'Room to floor', naira(Math.round(dailyRoom))]].map(([k, v]) => (
              <div key={k} className="flex justify-between"><span className="text-white/40">{k}</span><span className="num">{v}</span></div>
            ))}
          </div>
          <button onClick={submit} className={`h-12 w-full rounded-xl text-[15px] font-black transition active:scale-[.99] ${blocked ? 'cursor-not-allowed bg-white/10 text-white/40' : long ? 'bg-[#22c55e] text-[#03100a] hover:brightness-110' : 'bg-[#ef4444] text-white hover:brightness-110'}`}>
            {blocked || `${type === 'market' ? (long ? 'Buy / Long' : 'Sell / Short') : `Place ${type} ${long ? 'buy' : 'sell'}`} ${sym}`}
          </button>
          <div className="flex items-start gap-1.5 text-[11px] leading-snug text-white/35"><Info size={12} className="mt-0.5 shrink-0" />Live Hyperliquid prices. Challenge accounts are simulated: orders fill on the real mid price and are tracked on your Cera account.</div>
        </div>
      </div>

      {/* positions / orders / history */}
      <div className="border-t border-white/[.06]">
        <div className="flex gap-5 overflow-x-auto px-4 text-[13px] font-bold">
          {[['pos', `Positions (${positions.length})`], ['ord', `Open orders (${orders.length})`], ['hist', 'Trade history']].map(([k, l]) => <button key={k} onClick={() => setBottom(k)} className={`whitespace-nowrap py-3 ${bottom === k ? 'border-b-2 border-[#97fce4] text-white' : 'text-white/40'}`}>{l}</button>)}
          {bottom === 'pos' && positions.length > 0 && <button onClick={closeAllPos} className="ml-auto whitespace-nowrap py-3 text-[12px] text-[#f87171]">Close all</button>}
        </div>
        <div className="overflow-x-auto">
          {bottom === 'pos' && (
            <table className="w-full min-w-[920px] text-[12.5px]">
              <thead><tr className="text-left text-[11px] text-white/35">{['Market', 'Size', 'Entry', 'Mark', 'Liq. price', 'Margin', 'PnL (ROE)', 'TP / SL', ''].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {positions.map((p) => {
                    const u = upnl(p)
                    const roe = (u / p.margin) * 100
                    return (
                      <motion.tr key={p.id} initial={{ opacity: 0, backgroundColor: 'rgba(151,252,228,.12)' }} animate={{ opacity: 1, backgroundColor: 'rgba(0,0,0,0)' }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} className="border-t border-white/[.05]">
                        <td className="px-4 py-2.5"><button onClick={() => setSym(p.sym)} className="flex items-center gap-2"><span className={`h-6 w-1 rounded-full ${p.side === 'long' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} /><Coin sym={p.sym.toLowerCase()} size={18} /><span className="font-bold">{p.sym}</span><span className={`rounded px-1 text-[10.5px] font-bold ${p.side === 'long' ? 'bg-[#22c55e]/15 text-[#4ade80]' : 'bg-[#ef4444]/15 text-[#f87171]'}`}>{p.side === 'long' ? 'Long' : 'Short'} {p.lev}x</span></button></td>
                        <td className="num px-4">{p.qty.toFixed(4)} {p.sym}</td>
                        <td className="num px-4">{fp(p.entry)}</td>
                        <td className="num px-4">{fp(markOf(p.sym) ?? p.entry)}</td>
                        <td className="num px-4 text-amber-300">{fp(p.liq)}</td>
                        <td className="num px-4">{naira(Math.round(p.margin))}</td>
                        <td className={`num px-4 font-bold ${u >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{signedNaira(u)} <span className="font-medium opacity-80">({pct(roe)})</span></td>
                        <td className="num px-4 text-white/60">{p.tp ? fp(p.tp) : 'None'} / {p.sl ? fp(p.sl) : 'None'}</td>
                        <td className="px-4 text-right"><button onClick={() => closePos(p)} className="rounded-md bg-white/[.08] px-3 py-1 text-[12px] font-bold hover:bg-white/15">Close</button></td>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          )}
          {bottom === 'ord' && (
            <table className="w-full min-w-[760px] text-[12.5px]">
              <thead><tr className="text-left text-[11px] text-white/35">{['Market', 'Type', 'Side', 'Price', 'Size', 'Margin', 'TP / SL', 'Placed', ''].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-white/[.05]">
                    <td className="px-4 py-2.5"><span className="flex items-center gap-2"><Coin sym={o.sym.toLowerCase()} size={18} /><span className="font-bold">{o.sym}</span></span></td>
                    <td className="px-4 capitalize">{o.type === 'stop' ? 'Stop market' : 'Limit'}{o.reduce ? ' · reduce' : ''}</td>
                    <td className={`px-4 font-bold ${o.side === 'long' ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{o.side === 'long' ? 'Buy' : 'Sell'}</td>
                    <td className="num px-4">{fp(o.price)}</td>
                    <td className="num px-4">{o.qty.toFixed(4)}</td>
                    <td className="num px-4">{naira(Math.round(o.margin))}</td>
                    <td className="num px-4 text-white/60">{o.tp ? fp(o.tp) : 'None'} / {o.sl ? fp(o.sl) : 'None'}</td>
                    <td className="num px-4 text-white/40">{o.created}</td>
                    <td className="px-4 text-right"><button onClick={() => cancelOrder(o)} className="rounded-md bg-white/[.08] px-3 py-1 text-[12px] font-bold hover:bg-white/15">Cancel</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {bottom === 'hist' && (
            <table className="w-full min-w-[760px] text-[12.5px]">
              <thead><tr className="text-left text-[11px] text-white/35">{['Time', 'Market', 'Action', 'Price', 'Size', 'Realised', 'Note'].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {fills.map((f) => (
                  <tr key={f.id} className="border-t border-white/[.05]">
                    <td className="num px-4 py-2.5 text-white/40">{f.t}</td>
                    <td className="px-4"><span className="flex items-center gap-2"><Coin sym={f.sym.toLowerCase()} size={16} /><span className="font-bold">{f.sym}</span></span></td>
                    <td className="px-4">{f.side}</td>
                    <td className="num px-4">{fp(f.price)}</td>
                    <td className="num px-4">{f.qty.toFixed(4)}</td>
                    <td className={`num px-4 font-bold ${f.pnl >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{signedNaira(f.pnl)}</td>
                    <td className="px-4 text-white/50">{f.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {((bottom === 'pos' && !positions.length) || (bottom === 'ord' && !orders.length) || (bottom === 'hist' && !fills.length)) && (
            <div className="px-4 py-10 text-center text-[13px] text-white/35">{bottom === 'pos' ? 'No open positions. Place a market order to open one.' : bottom === 'ord' ? 'No open orders. Limit and stop orders wait here until they trigger.' : 'No trades yet.'}</div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div key={toast.k} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            className={`fixed bottom-6 right-6 z-50 max-w-sm rounded-xl border px-4 py-3 text-[13px] font-bold shadow-2xl ${toast.tone === 'bad' ? 'border-red-500/30 bg-[#2a0d0d] text-[#fca5a5]' : 'border-[#97fce4]/30 bg-[#0b1d17] text-[#97fce4]'}`}>
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
