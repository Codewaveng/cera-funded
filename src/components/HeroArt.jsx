import { motion } from 'framer-motion'
import { Check, TrendingUp, ShieldCheck } from 'lucide-react'
import { Counter } from './motion'
import { Pair } from './Icons'

const ease = [0.22, 1, 0.36, 1]

// Smooth equity path generated once.
const PTS = (() => {
  const out = []; let y = 150
  for (let i = 0; i <= 28; i++) {
    y += Math.sin(i * 1.3) * 9 + Math.cos(i * 0.7) * 6 - 4.2
    out.push([i * (360 / 28), Math.min(170, Math.max(18, y))])
  }
  return out
})()
const line = PTS.map((p, i) => {
  if (!i) return `M${p[0]} ${p[1]}`
  const [px, py] = PTS[i - 1]; const cx = (px + p[0]) / 2
  return `C${cx} ${py} ${cx} ${p[1]} ${p[0]} ${p[1]}`
}).join(' ')
const area = `${line} L360 190 L0 190 Z`

function Bar({ label, used, limit, tone = 'brand', delay }) {
  const pct = (used / limit) * 100
  return (
    <div>
      <div className="flex justify-between text-[11.5px]"><span className="text-ink-3">{label}</span><span className="num font-medium text-ink">{used}% <span className="text-ink-4">/ {limit}%</span></span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist">
        <motion.div className={`h-full rounded-full ${tone === 'brand' ? 'bg-brand-500' : 'bg-lime'}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.2, delay, ease }} />
      </div>
    </div>
  )
}

export default function HeroArt() {
  return (
    <div className="relative mx-auto w-full max-w-[520px] select-none">
      <div className="absolute inset-6 -z-10 rounded-[40px] bg-gradient-to-br from-brand-300/50 via-lime/30 to-transparent blur-3xl" />

      <motion.div initial={{ opacity: 0, y: 30, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.9, ease, delay: 0.2 }}
        className="card relative overflow-hidden p-5 shadow-lift sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><TrendingUp size={18} /></div>
            <div>
              <div className="text-[13px] font-semibold">CF208341</div>
              <div className="text-[11.5px] text-ink-4">2 Step · ₦10M · MT5</div>
            </div>
          </div>
          <span className="chip bg-brand-50 text-brand-700 ring-1 ring-brand-500/15"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-brand-500" />Funded</span>
        </div>
        <div className="mt-5">
          <div className="text-[12px] text-ink-4">Equity</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <Counter value={11248020} prefix="₦"className="text-[28px] font-semibold tracking-tight sm:text-[32px]" />
            <span className="num text-sm font-semibold text-brand-600">+12.48%</span>
          </div>
        </div>
        <svg viewBox="0 0 360 190" className="mt-3 h-[150px] w-full sm:h-[170px]" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0FB863" stopOpacity=".25" /><stop offset="1" stopColor="#0FB863" stopOpacity="0" /></linearGradient>
          </defs>
          {[40, 85, 130, 175].map((y) => <line key={y} x1="0" x2="360" y1={y} y2={y} stroke="#EEF2F0" strokeDasharray="3 5" />)}
          <motion.path d={area} fill="url(#ha)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.8 }} />
          <motion.path d={line} fill="none" stroke="#0FB863" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: 'easeInOut', delay: 0.4 }} />
          <motion.circle cx={PTS.at(-1)[0] - 3} cy={PTS.at(-1)[1]} r="5" fill="#C8F542" stroke="#077842" strokeWidth="2.5" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.1, type: 'spring' }} />
        </svg>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4">
          <Bar label="Trailing drawdown" used={3.4} limit={20} delay={0.8} />
          <Bar label="Profit target" used={6.2} limit={10} tone="lime" delay={1} />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, x: -20, y: 10 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 1.0, duration: 0.7, ease }}
        className="absolute -left-3 top-[54%] sm:-left-14">
        <div className="card flex animate-floaty items-center gap-3 p-3 pr-4 shadow-lift">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-500 text-white"><Check size={18} strokeWidth={3} /></div>
          <div>
            <div className="text-[11px] text-ink-4">Payout approved</div>
            <div className="num text-[15px] font-semibold">+₦842,600</div>
            <div className="text-[10.5px] text-ink-4">to GTBank ••4821</div>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, x: 20, y: 10 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 1.3, duration: 0.7, ease }}
        className="absolute -bottom-6 -right-2 sm:-right-10">
        <div className="card flex animate-floaty items-center gap-3 p-3 pr-4 shadow-lift [animation-delay:-3s]">
          <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90">
            <circle cx="20" cy="20" r="16" fill="none" stroke="#EEF2F0" strokeWidth="4" />
            <motion.circle cx="20" cy="20" r="16" fill="none" stroke="#0FB863" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.6, duration: 1.2 }} />
          </svg>
          <div>
            <div className="text-[11px] text-ink-4">Phase 1 · 8% target</div>
            <div className="text-[14px] font-semibold">Passed in 9 days</div>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.6 }}
        className="absolute -top-5 right-4 hidden sm:block">
        <div className="chip bg-ink py-1.5 pl-2 pr-3 text-white shadow-lift"><ShieldCheck size={14} className="text-lime" /> Risk in check</div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8, duration: 0.6 }}
        className="absolute -top-7 left-2 sm:-left-6">
        <div className="card flex items-center gap-3 px-3 py-2 shadow-lift">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold"><Pair flags={['gb', 'us']} size={16} />GBPUSD <span className="num text-brand-600">+0.31%</span></span>
          <span className="h-4 w-px bg-line" />
          <span className="flex items-center gap-1.5 text-[12px] font-semibold"><Pair flags={['us', 'jp']} size={16} />USDJPY <span className="num text-brand-600">+0.18%</span></span>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <span className="hidden items-center gap-1.5 text-[12px] font-semibold sm:flex"><Pair flags={['eu', 'us']} size={16} />EURUSD <span className="num text-brand-600">+0.12%</span></span>
        </div>
      </motion.div>
    </div>
  )
}
