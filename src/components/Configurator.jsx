import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Target, ShieldAlert, TrendingDown, CalendarDays, Percent, Gauge, Zap, Sparkles, Layers } from 'lucide-react'
import { MARKET_INFO, MARKET_PLANS, PLAN_ORDER, SIZES, fmtSize, naira } from '../data/plans'
import { Coin, Pair } from './Icons'

const PROMO_CODE = 'CERA20' // optional launch code, 20% off at checkout

export default function Configurator() {
  const market = 'forex' // every challenge runs on MetaTrader 5
  const [model, setModel] = useState('two-step')
  const [size, setSize] = useState(1000000)
  const info = MARKET_INFO[market]
  const plans = MARKET_PLANS[market]
  const p = plans[model]
  const price = p.prices[size]
  const stats = [
    [Target, 'Profit target', p.target], [TrendingDown, 'Daily loss', p.daily], [ShieldAlert, 'Drawdown', p.max],
    [CalendarDays, 'Min days', p.days], [Percent, 'Profit split', p.split], [Gauge, 'Leverage', p.leverage],
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        {/* platform: MT5 only */}
        <div className="card-dark flex items-center gap-4 p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white"><img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-8 w-8" /></span>
          <span className="min-w-0">
            <span className="block text-[16px] font-bold text-white">MetaTrader 5</span>
            <span className="block text-[12.5px] text-dim">{info.instruments} · desktop, web and mobile</span>
          </span>
          <span className="ml-auto hidden shrink-0 -space-x-2 sm:flex"><Pair flags={['eu', 'us']} size={26} /><Pair flags={['gb', 'jp']} size={26} /></span>
        </div>

        {/* model */}
        <div className="card-dark p-5">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.12em] text-dim"><Layers size={14} />Model</div>
          <div className="grid gap-3 sm:grid-cols-2">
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

          {/* sizes */}
          <div className="card-dark p-5">
            <div className="mb-3 text-[13px] font-bold uppercase tracking-[0.12em] text-dim">Account size</div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 [&>*]:min-w-0">
              {SIZES.map((s) => {
                const on = s === size
                return (
                  <button key={s} onClick={() => setSize(s)} className={`rounded-2xl border px-3 py-3 text-left transition ${on ? 'border-lime/60 bg-lime/[.08]' : 'border-white/10 hover:border-white/25'}`}>
                    <div className={`num text-[19px] font-bold ${on ? 'text-lime' : 'text-white'}`}>{fmtSize(s)}</div>
                    <div className="num mt-0.5 text-[12.5px] text-brand-300">{naira(p.prices[s])}</div>
                  </button>
                )
              })}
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
              <span className="chip bg-lime px-2.5 py-1 text-[11px] font-bold text-ink">ONE-TIME FEE</span>
              <span className="text-[12px] text-dim">MetaTrader 5</span>
            </div>
            <div className="mt-5 text-[14px] text-white/70">{p.name} challenge · {fmtSize(size)}</div>
            <AnimatePresence mode="popLayout">
              <motion.div key={`${market}${model}${size}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.3 }} className="mt-1 flex items-end gap-3">
                <span className="num text-[48px] font-black leading-none tracking-[-0.04em] text-white">{naira(price)}</span>
              </motion.div>
            </AnimatePresence>
            <div className="mt-2 text-[12.5px] text-dim">One time fee. No subscriptions, no free resets.</div>
            <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-5 text-[14px] text-white/85">
              {p.rules.slice(0, 6).map(([k, v]) => (
                <li key={k} className="flex justify-between gap-4"><span className="text-dim">{k}</span><span className="text-right font-medium">{v}</span></li>
              ))}
            </ul>
            <Link to={`/dashboard/new-challenge?market=${market}&plan=${model}&size=${size}`} className="btn btn-lg btn-lime mt-6 w-full text-[16px] font-bold">
              Start challenge <ArrowRight size={18} />
            </Link>
            <div className="mt-3 text-center text-[12px] text-dim">Launch offer: code <b className="text-lime">{PROMO_CODE}</b> takes 20% off at checkout</div>
          </div>
        </div>
        <div className="card-dark flex flex-wrap items-center justify-center gap-2 p-4 text-[12px] font-bold text-white">
          <span className="flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5"><Coin sym="usdt" size={16} />Pay in USDT</span>
          {['TRON', 'BNB Chain', 'TON', 'Ethereum'].map((n) => <span key={n} className="flex h-8 items-center rounded-lg bg-white/[.05] px-2.5 font-medium text-white/70">{n}</span>)}
        </div>
      </div>
    </div>
  )
}
