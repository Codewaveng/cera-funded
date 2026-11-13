import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PLANS, PLAN_ORDER, SIZES, fmtSize, naira } from '../data/plans'
import { Coin, Pair, MT5Sign, CTraderSign } from './Icons'

export function Segmented({ options, value, onChange, id, size = 'md', dark = false }) {
  return (
    <div className={`inline-flex rounded-full p-1 ${dark ? 'bg-white/10' : 'bg-mist ring-1 ring-line'}`} role="tablist">
      {options.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`relative whitespace-nowrap rounded-full font-medium transition-colors ${size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-4 py-2 text-[14px] sm:px-5'} ${value === k ? (dark ? 'text-ink' : 'text-white') : dark ? 'text-white/70 hover:text-white' : 'text-ink-3 hover:text-ink'}`}>
          {value === k && <motion.span layoutId={id} className={`absolute inset-0 rounded-full ${dark ? 'bg-white' : 'bg-ink'}`} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
}

export default function PlanPicker() {
  const [plan, setPlan] = useState('two-step')
  const [size, setSize] = useState(1000000)
  const p = PLANS[plan]
  const price = p.prices[size]

  return (
    <div className="card overflow-hidden p-2 shadow-lift">
      <div className="flex flex-col gap-3 rounded-[14px] bg-mist/70 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="overflow-x-auto"><Segmented id="plan-tab" options={PLAN_ORDER.map((k) => [k, PLANS[k].name])} value={plan} onChange={setPlan} /></div>
        <div className="flex items-center gap-2 text-[13px] text-ink-3">
          <span className="flex -space-x-1.5"><Pair flags={['eu', 'us']} size={20} /></span>
          <span className="flex -space-x-1.5"><Coin sym="btc" size={20} /><Coin sym="eth" size={20} /><Coin sym="sol" size={20} /></span>
          <span className="font-medium text-ink-2">Forex + Crypto on every plan</span>
        </div>
      </div>

      <div className="grid gap-2 p-3 sm:p-5 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
        <div>
          <div className="text-[13px] font-medium text-ink-3">Account size (naira)</div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SIZES.map((s) => (
              <button key={s} onClick={() => setSize(s)}
                className={`num rounded-xl border px-2 py-3 text-[15px] font-semibold transition-all ${s === size ? 'border-brand-500 bg-brand-50 text-brand-700 ring-4 ring-brand-500/10' : 'border-line bg-white hover:border-ink/20'}`}>
                {fmtSize(s)}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.dl key={plan} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="mt-6 grid gap-x-8 sm:grid-cols-2">
              {p.rules.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b border-dashed border-line py-3 text-[14.5px]">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </motion.dl>
          </AnimatePresence>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-2xl bg-ink p-6 text-white lg:mt-0">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-white/60">{p.name} · {fmtSize(size)} account</span>
              <span className="chip bg-lime px-2 py-0.5 text-[11px] font-semibold text-ink">{p.tag}</span>
            </div>
            <AnimatePresence mode="popLayout">
              <motion.div key={`${plan}${size}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }}
                className="num mt-5 text-[44px] font-semibold leading-none tracking-tight sm:text-[50px]">
                {naira(price)}
              </motion.div>
            </AnimatePresence>
            <div className="mt-2 text-[13px] text-white/50">One time fee{plan !== 'instant' ? ' · refunded with first payout' : ''}</div>
            <p className="mt-5 text-[14.5px] leading-relaxed text-white/75">{p.blurb}</p>
            <ul className="mt-5 space-y-2 text-[14px] text-white/85">
              <li className="flex items-center gap-2"><Check size={15} className="text-lime" />Forex, gold, indices + 30 crypto pairs</li>
              <li className="flex items-center gap-2"><Check size={15} className="text-lime" />Payouts to your Nigerian bank in 24h</li>
              <li className="flex items-center gap-2"><Check size={15} className="text-lime" /><span className="flex items-center gap-1.5">Trade on <MT5Sign size={16} white /> MT5 or <CTraderSign size={16} white /> cTrader</span></li>
            </ul>
            <Link to={`/dashboard/new-challenge?plan=${plan}&size=${size}`} className="btn btn-lg btn-lime mt-7 w-full">
              Start {p.name} challenge <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
