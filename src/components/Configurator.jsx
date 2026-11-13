import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Target, ShieldAlert, TrendingDown, CalendarDays, Percent, Gauge, Zap, Sparkles, Layers } from 'lucide-react'
import { MARKET_INFO, MARKET_PLANS, PLAN_ORDER, SIZES, fmtSize, naira } from '../data/plans'
import { Coin, Pair, Logo3P } from './Icons'

const PROMO = 0.2 // launch offer, code CERA20

const PlatformTile = ({ name, active, onClick }) => {
  const logos = {
    MT5: <img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-7 w-7" />,
    cTrader: <img src="/brand/partners/ctrader-icon.svg" alt="" className="h-7 w-7" />,
    Hyperliquid: <img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-7 w-7" />,
  }
  return (
    <button onClick={onClick} className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-lime/60 bg-lime/[.08]' : 'border-white/10 bg-white/[.02] hover:border-white/25'}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/[.06]">{logos[name]}</span>
      <span>
        <span className="block text-[15px] font-bold text-white">{name === 'MT5' ? 'MetaTrader 5' : name}</span>
        <span className="block text-[12px] text-dim">{name === 'Hyperliquid' ? 'Onchain perps, 24/7' : name === 'MT5' ? 'Desktop, web, mobile' : 'Fast fills, depth of market'}</span>
      </span>
      {active && <Check size={18} className="ml-auto text-lime" />}
    </button>
  )
}

export default function Configurator({ initialMarket = 'forex' }) {
  const [market, setMarket] = useState(initialMarket)
  const [model, setModel] = useState('two-step')
  const [size, setSize] = useState(1000000)
  const [platform, setPlatform] = useState(MARKET_INFO[initialMarket].platforms[0])
  const info = MARKET_INFO[market]
  const plans = MARKET_PLANS[market]
  const p = plans[model]
  const full = p.prices[size]
  const price = Math.round(full * (1 - PROMO) / 100) * 100

  const switchMarket = (m) => { setMarket(m); setPlatform(MARKET_INFO[m].platforms[0]) }
  const stats = [
    [Target, 'Profit target', p.target], [TrendingDown, 'Daily loss', p.daily], [ShieldAlert, 'Max loss', p.max],
    [CalendarDays, 'Min days', p.days], [Percent, 'Profit split', p.split], [Gauge, 'Leverage', p.leverage],
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        {/* market switch */}
        <div className="card-dark flex flex-col gap-3 p-2 sm:flex-row">
          {['forex', 'crypto'].map((m) => (
            <button key={m} onClick={() => switchMarket(m)} className={`relative flex flex-1 items-center gap-3 rounded-xl px-4 py-3 text-left transition ${market === m ? '' : 'hover:bg-white/[.03]'}`}>
              {market === m && <motion.span layoutId="mkt-pill" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500/25 to-lime/10 ring-1 ring-brand-400/40" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
              <span className="relative flex -space-x-2">
                {m === 'forex' ? <><Pair flags={['eu', 'us']} size={26} /></> : <><Coin sym="btc" size={28} /><Coin sym="hype" size={28} /></>}
              </span>
              <span className="relative">
                <span className="block text-[16px] font-bold text-white">{MARKET_INFO[m].title}</span>
                <span className="block text-[12.5px] text-dim">on {MARKET_INFO[m].venue} · {MARKET_INFO[m].hours}</span>
              </span>
            </button>
          ))}
        </div>

        {/* model */}
        <div className="card-dark p-5">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.12em] text-dim"><Layers size={14} />Model</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_ORDER.map((k) => {
              const m = plans[k]
              const on = model === k
              return (
                <button key={k} onClick={() => setModel(k)} className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition ${on ? 'border-lime/60 bg-lime/[.07]' : 'border-white/10 hover:border-white/25'}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[18px] font-bold ${on ? 'text-lime' : 'text-white'}`}>{m.name}</span>
                    <span className={`chip px-2 py-0.5 text-[10.5px] ${k === 'two-step' ? 'bg-lime text-ink' : 'bg-white/10 text-white/80'}`}>{k === 'instant' ? <Zap size={11} /> : k === 'two-step' ? <Sparkles size={11} /> : null}{m.tag}</span>
                  </div>
                  <p className="mt-2 text-[13px] leading-snug text-dim">{m.short}</p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          {/* platform */}
          <div className="card-dark p-5">
            <div className="mb-3 text-[13px] font-bold uppercase tracking-[0.12em] text-dim">Platform</div>
            <div className="space-y-2.5">
              {info.platforms.map((pl) => <PlatformTile key={pl} name={pl} active={platform === pl} onClick={() => setPlatform(pl)} />)}
            </div>
            {market === 'crypto' && <img src="/brand/partners/powered-by-hyperliquid-white.svg" alt="Powered by Hyperliquid" className="mt-4 h-5 w-auto opacity-80" />}
          </div>
          {/* sizes */}
          <div className="card-dark p-5">
            <div className="mb-3 text-[13px] font-bold uppercase tracking-[0.12em] text-dim">Account size</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 [&>*]:min-w-0">
              {SIZES.map((s) => {
                const on = s === size
                return (
                  <button key={s} onClick={() => setSize(s)} className={`rounded-2xl border px-3 py-3 text-left transition ${on ? 'border-lime/60 bg-lime/[.08]' : 'border-white/10 hover:border-white/25'}`}>
                    <div className={`num text-[19px] font-bold ${on ? 'text-lime' : 'text-white'}`}>{fmtSize(s)}</div>
                    <div className="num mt-0.5 text-[12px] text-brand-300">{naira(Math.round(p.prices[s] * (1 - PROMO) / 100) * 100)}</div>
                    <div className="num text-[11px] text-white/30 line-through">{naira(p.prices[s])}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* rule stats */}
        <AnimatePresence mode="wait">
          <motion.div key={market + model} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 [&>*]:min-w-0">
            {stats.map(([I, l, v]) => (
              <div key={l} className="card-dark flex items-center gap-3 p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300"><I size={17} /></span>
                <span className="min-w-0"><span className="block text-[12px] text-dim">{l}</span><span className="block truncate text-[15px] font-bold text-white">{v}</span></span>
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* summary */}
      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="relative overflow-hidden rounded-3xl border border-lime/30 bg-gradient-to-b from-brand-900/80 to-night-2 p-6">
          <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-lime/20 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="chip bg-lime px-2.5 py-1 text-[11px] font-bold text-ink">LAUNCH · 20% OFF</span>
              <span className="text-[12px] text-dim">{info.name} · {platform}</span>
            </div>
            <div className="mt-5 text-[14px] text-white/70">{p.name} challenge · {fmtSize(size)}</div>
            <AnimatePresence mode="popLayout">
              <motion.div key={`${market}${model}${size}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.3 }} className="mt-1 flex items-end gap-3">
                <span className="num text-[48px] font-black leading-none tracking-[-0.04em] text-white">{naira(price)}</span>
                <span className="num pb-1.5 text-[15px] text-white/35 line-through">{naira(full)}</span>
              </motion.div>
            </AnimatePresence>
            <div className="mt-2 text-[12.5px] text-dim">One time fee{model !== 'instant' ? ', refunded with your first payout' : ''}</div>
            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5 text-[14px] text-white/85">
              {p.rules.slice(0, 6).map(([k, v]) => (
                <li key={k} className="flex justify-between gap-4"><span className="text-dim">{k}</span><span className="text-right font-medium">{v}</span></li>
              ))}
            </ul>
            <Link to={`/dashboard/new-challenge?market=${market}&plan=${model}&size=${size}`} className="btn btn-lg btn-lime mt-6 w-full text-[16px] font-bold">
              Start challenge <ArrowRight size={18} />
            </Link>
            <div className="mt-3 text-center text-[12px] text-dim">Code <b className="text-lime">CERA20</b> applied at checkout</div>
          </div>
        </div>
        <div className="card-dark flex flex-wrap items-center justify-center gap-2 p-4">
          <span className="grid h-8 place-items-center rounded-lg bg-white px-2.5"><Logo3P name="visa" size={32} /></span>
          <span className="grid h-8 place-items-center rounded-lg bg-white px-2"><Logo3P name="mastercard" size={22} /></span>
          <span className="grid h-8 place-items-center rounded-lg bg-white px-2.5 text-[12px] font-bold italic text-[#00425F]">Verve</span>
          <span className="grid h-8 place-items-center rounded-lg bg-white/10 px-2.5 text-[12px] font-bold text-white">₦ Transfer</span>
          <span className="flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[12px] font-bold text-white"><Coin sym="usdt" size={16} />USDT</span>
        </div>
      </div>
    </div>
  )
}
