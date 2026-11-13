import { Suspense, lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, BadgeCheck, Check, X as XIcon, ShieldCheck, Clock3, Wallet, Search, Zap, ChevronRight } from 'lucide-react'
import Configurator from '../components/Configurator'
import FaqList from '../components/FaqList'
import { Reveal, Stagger, item, Counter, Marquee } from '../components/motion'
import { Testimonials } from '../components/sections'
import { Coin, Pair } from '../components/Icons'
import Flag from '../components/Flag'
import { Mark } from '../components/Logo'
import { PAYOUTS, MARKETS } from '../data/mock'
import { FAQ } from '../data/faq'
import { naira } from '../data/plans'

const HeroScene = lazy(() => import('../components/HeroScene'))
const ease = [0.22, 1, 0.36, 1]

function useIsMobile() {
  const [m, setM] = useState(typeof window !== 'undefined' && window.innerWidth < 1024)
  useEffect(() => { const on = () => setM(window.innerWidth < 1024); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  return m
}

/* ---------------- Shared bits ---------------- */
function Label({ children, dark }) {
  return <span className={`eyebrow ${dark ? 'text-lime' : ''}`}>{children}</span>
}
function Title({ a, b, dark, className = '' }) {
  return (
    <h2 className={`h-section ${className}`}>
      <span className={dark ? 'text-white' : 'text-ink'}>{a}</span>{' '}
      <span className={dark ? 'text-white/35' : 'text-ink/30'}>{b}</span>
    </h2>
  )
}

/* ---------------- Hero ---------------- */
function Hero() {
  const mobile = useIsMobile()
  return (
    <section className="relative overflow-hidden bg-night text-white">
      <div className="night-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_40%,#000_20%,transparent_70%)]" />
      <div className="absolute -right-40 top-10 h-[640px] w-[640px] rounded-full bg-brand-500/25 blur-[140px]" />
      <div className="absolute -left-40 bottom-0 h-[420px] w-[420px] rounded-full bg-lime/10 blur-[120px]" />

      <div className={`absolute ${mobile ? 'inset-x-0 top-[380px] h-[440px] opacity-50' : 'bottom-0 right-[-4%] top-0 w-[56%]'}`}>
        <Suspense fallback={null}><HeroScene compact={mobile} /></Suspense>
      </div>

      <div className="wrap relative pb-10 pt-32 sm:pt-40 lg:pb-14 lg:pt-44">
        <div className="relative z-10 max-w-[700px]">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="flex flex-wrap items-center gap-2">
            <span className="glass inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[12.5px] font-medium text-white/85"><span className="grid h-6 w-6 place-items-center rounded-full bg-white"><img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-4 w-4" /></span>Forex on MT5</span>
            <span className="glass inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[12.5px] font-medium text-white/85"><span className="grid h-6 w-6 place-items-center rounded-full bg-night-3"><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-4 w-4" /></span>Crypto on Hyperliquid</span>
          </motion.div>
          <h1 className="h-mega mt-7">
            {[['Trade forex.', 'text-white'], ['Trade crypto.', 'text-white/40'], ['Paid in naira.', 'bg-gradient-to-r from-brand-300 via-lime to-brand-300 bg-clip-text text-transparent']].map(([l, c], i) => (
              <span key={l} className="block overflow-hidden pb-[0.06em]">
                <motion.span className={`block ${c}`} initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 1, ease, delay: 0.1 + i * 0.12 }}>{l}</motion.span>
              </span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.5 }} className="mt-7 max-w-[500px] text-[17px] leading-relaxed text-white/65 sm:text-[18px]">
            Naira accounts up to ₦10M. Prove your edge on MT5 or Hyperliquid, keep up to 90% of the profit and get paid to your Nigerian bank in under 24 hours.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.6 }} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/challenges" className="btn btn-lg btn-lime group font-bold">Get funded from ₦7,600 <ArrowRight size={18} className="transition group-hover:translate-x-0.5" /></Link>
            <a href="#build" className="btn btn-lg border border-white/15 bg-white/[.04] text-white backdrop-blur hover:bg-white/10">Build your challenge</a>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, ease, delay: 0.9 }}
          className="glass relative z-10 mt-14 w-full max-w-[340px] rounded-3xl p-3 lg:absolute lg:bottom-[210px] lg:right-8 lg:mt-0">
          <div className="flex items-center justify-between px-2 pb-2 pt-1 text-[13px]">
            <span className="flex items-center gap-2 font-bold"><span className="h-2 w-2 animate-pulseDot rounded-full bg-lime" />Verified payouts</span>
            <span className="text-dim">Last 24h</span>
          </div>
          <div className="space-y-1.5">
            {PAYOUTS.slice(0, 4).map((p, i) => (
              <motion.div key={p.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 + i * 0.1 }} className="flex items-center gap-3 rounded-2xl bg-white/[.05] px-3 py-2.5">
                <Flag cc={p.country} size={22} />
                <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-bold">{p.name}</div><div className="text-[11.5px] text-dim">{p.plan}</div></div>
                <div className="num text-[15px] font-bold text-lime">{naira(p.amount)}</div>
              </motion.div>
            ))}
          </div>
          <Link to="/payouts" className="mt-2 flex items-center justify-center gap-1 rounded-2xl py-2 text-[12.5px] text-white/70 hover:text-white">See all, every one verifiable <ChevronRight size={14} /></Link>
        </motion.div>

        <Stagger className="glass relative z-10 mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-3xl lg:mt-24 lg:grid-cols-4">
          {[[620, '₦', 'M+', 'Rewards paid'], [18400, '', '+', 'Traders funded'], [24, '<', 'h', 'Payout review'], [90, '', '%', 'Max profit split']].map(([v, pre, suf, l]) => (
            <motion.div key={l} variants={item} className="bg-night/40 px-5 py-5 sm:px-7">
              <div className="text-[12.5px] text-dim">{l}</div>
              <Counter value={v} prefix={pre} suffix={suf} className="mt-1 block text-[30px] font-black tracking-tight text-lime sm:text-[38px]" />
            </motion.div>
          ))}
        </Stagger>
        <p className="mt-3 text-[11.5px] text-white/30">Placeholder figures until launch.</p>
      </div>
    </section>
  )
}

/* ---------------- Platform strip ---------------- */
function PlatformStrip() {
  const items = [
    <img key="mt5" src="/brand/partners/metatrader5.svg" alt="MetaTrader 5" className="h-7 w-auto" />,
    <img key="ct" src="/brand/partners/ctrader-logo-dark.svg" alt="cTrader" className="h-9 w-auto" />,
    <img key="hl" src="/brand/partners/hyperliquid-logo-dark.svg" alt="Hyperliquid" className="h-6 w-auto" />,
    ...MARKETS.crypto.slice(0, 6).map(([s, c]) => <span key={s} className="flex items-center gap-2 text-[15px] font-bold text-ink-2"><Coin sym={c} size={26} />{s}</span>),
    ...MARKETS.forex.slice(0, 4).map(([s, f]) => <span key={s} className="flex items-center gap-2 text-[15px] font-bold text-ink-2"><Pair flags={f} size={22} />{s}</span>),
  ]
  return (
    <section className="border-b border-line bg-white py-7">
      <div className="wrap mb-4 text-center text-[12px] font-bold uppercase tracking-[0.16em] text-ink-4">Trade on the platforms you already trust</div>
      <Marquee><div className="flex items-center gap-14 px-7">{items}</div></Marquee>
    </section>
  )
}

/* ---------------- Configurator ---------------- */
function Build() {
  return (
    <section id="build" className="relative overflow-hidden bg-night py-24 text-white sm:py-32">
      <div className="absolute left-1/2 top-0 h-[400px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/15 blur-[120px]" />
      <div className="wrap relative">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Label dark>Build your challenge</Label></Reveal>
          <Reveal delay={0.05}><Title dark a="Your market." b="Your rules." className="mt-4" /></Reveal>
          <Reveal delay={0.1}><p className="mx-auto mt-5 max-w-xl text-[17px] text-white/60">Pick forex or crypto, a model and a naira account size. The price and every rule update live.</p></Reveal>
        </div>
        <Reveal delay={0.15} className="mt-14"><Configurator /></Reveal>
      </div>
    </section>
  )
}

/* ---------------- Two markets ---------------- */
function CandleArt() {
  const bars = [[30, 50, 1], [44, 40, 1], [38, 30, 0], [58, 56, 1], [52, 34, 0], [70, 60, 1], [84, 48, 1], [76, 28, 0], [98, 64, 1], [112, 52, 1]]
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full">
      <defs>
        <linearGradient id="cu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6BE3A2" /><stop offset="1" stopColor="#077842" /></linearGradient>
        <linearGradient id="cd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4a42" /><stop offset="1" stopColor="#0c1712" /></linearGradient>
        <filter id="gl"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <path d="M10 170 C 70 160, 90 120, 150 110 S 240 60, 310 30" fill="none" stroke="#C8F542" strokeWidth="3" filter="url(#gl)" opacity=".6" />
      {bars.map(([b, h, up], i) => {
        const x = 20 + i * 29, y = 190 - b - h
        return (
          <motion.g key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.6, ease }}>
            <rect x={x + 9} y={y - 12} width="2" height={h + 24} fill="#cfe9dc" opacity=".6" />
            <rect x={x} y={y} width="20" height={h} rx="4" fill={`url(#${up ? 'cu' : 'cd'})`} stroke="rgba(255,255,255,.15)" />
          </motion.g>
        )
      })}
    </svg>
  )
}

function CoinOrbit() {
  const coins = ['btc', 'eth', 'sol', 'xrp', 'doge', 'bnb']
  return (
    <div className="relative mx-auto aspect-square h-full max-h-[220px]">
      <div className="absolute inset-0 rounded-full border border-white/10" />
      <div className="absolute inset-[18%] rounded-full border border-dashed border-white/15" />
      <div className="absolute inset-0 animate-[spin_28s_linear_infinite]">
        {coins.map((c, i) => {
          const a = (i / coins.length) * Math.PI * 2
          return <span key={c} className="absolute" style={{ left: `${50 + Math.cos(a) * 46}%`, top: `${50 + Math.sin(a) * 46}%`, transform: 'translate(-50%,-50%)' }}><Coin sym={c} size={38} className="animate-[spin_28s_linear_infinite_reverse] drop-shadow-[0_8px_20px_rgba(0,0,0,.5)]" /></span>
        })}
      </div>
      <div className="absolute inset-[32%] grid place-items-center rounded-full bg-gradient-to-br from-[#0f2a20] to-night shadow-[0_0_60px_rgba(151,252,228,.25)] ring-1 ring-[#97fce4]/40">
        <img src="/brand/partners/hyperliquid-mark.svg" alt="Hyperliquid" className="w-[62%]" />
      </div>
    </div>
  )
}

function TwoMarkets() {
  return (
    <section className="bg-night pb-24 text-white sm:pb-32">
      <div className="wrap">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Label dark>Two markets</Label></Reveal>
          <Reveal delay={0.05}><Title dark a="Forex or crypto." b="Why not both?" className="mt-4" /></Reveal>
        </div>
        <div className="mt-14 grid gap-4 lg:grid-cols-2">
          <Reveal className="group relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-night-3 to-night p-7 sm:p-9">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[14px] text-dim">Trade</div>
                <div className="text-[34px] font-black tracking-tight">Forex <span className="text-lime">&amp; gold</span></div>
              </div>
              <Link to="/challenges" aria-label="Forex challenges" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition group-hover:bg-lime group-hover:text-ink"><ArrowRight size={18} /></Link>
            </div>
            <div className="my-6 h-[200px]"><CandleArt /></div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center rounded-full bg-white px-3 py-1.5"><img src="/brand/partners/metatrader5.svg" alt="MetaTrader 5" className="h-5" /></span>
              <span className="flex items-center rounded-full bg-white px-3 py-1"><img src="/brand/partners/ctrader-logo-dark.svg" alt="cTrader" className="h-6" /></span>
              <span className="text-[13px] text-dim">40+ pairs · XAUUSD · NAS100 · 1:100</span>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="group relative overflow-hidden rounded-[28px] border border-[#97fce4]/20 bg-gradient-to-br from-[#082a22] to-night p-7 sm:p-9">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[14px] text-dim">Trade</div>
                <div className="text-[34px] font-black tracking-tight">Crypto <span className="text-[#97fce4]">perps</span></div>
              </div>
              <Link to="/challenges" aria-label="Crypto challenges" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition group-hover:bg-[#97fce4] group-hover:text-ink"><ArrowRight size={18} /></Link>
            </div>
            <div className="my-6 grid h-[200px] place-items-center"><CoinOrbit /></div>
            <div className="flex flex-wrap items-center gap-3">
              <img src="/brand/partners/powered-by-hyperliquid-white.svg" alt="Powered by Hyperliquid" className="h-5 w-auto" />
              <span className="text-[13px] text-dim">BTC · ETH · HYPE · SOL · 24/7 · up to 1:10</span>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ---------------- Payout wall ---------------- */
function Certificate({ p }) {
  return (
    <div className="relative w-[300px] shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-900 to-night p-5 text-white">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-lime/20 blur-2xl" />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-2 text-[12px] font-bold"><Mark size={20} />cera funded</span>
        <BadgeCheck size={18} className="text-lime" />
      </div>
      <div className="relative mt-6 text-[10.5px] font-bold uppercase tracking-[0.2em] text-lime">Payout certificate</div>
      <div className="num relative mt-1 text-[32px] font-black tracking-tight">{naira(p.amount)}</div>
      <div className="relative mt-1 flex items-center gap-2 text-[13px] text-white/70"><Flag cc={p.country} size={16} />{p.name} · {p.city}</div>
      <div className="relative mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-[11.5px] text-white/45"><span>{p.plan}</span><span>{p.date}</span></div>
    </div>
  )
}

function PayoutWall() {
  return (
    <section className="overflow-hidden bg-night pb-24 text-white sm:pb-32">
      <div className="wrap flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <Reveal><Label dark>Verified payouts</Label></Reveal>
          <Reveal delay={0.05}><Title dark a="Real traders." b="Real naira." className="mt-4" /></Reveal>
          <Reveal delay={0.1}><p className="mt-5 max-w-lg text-[17px] text-white/60">Every payout gets a certificate with its own ID. Paste any ID to check it yourself.</p></Reveal>
        </div>
        <Reveal delay={0.1} className="glass flex w-full max-w-md items-center gap-2 rounded-2xl p-2">
          <Search size={18} className="ml-2 text-white/40" />
          <input placeholder="CERT2611108426" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-white/30 focus:outline-none" />
          <button className="btn btn-md btn-lime font-bold">Verify</button>
        </Reveal>
      </div>
      <div className="mt-14 space-y-4">
        <Marquee><div className="flex gap-4 px-2">{PAYOUTS.map((p) => <Certificate key={p.name + p.amount} p={p} />)}</div></Marquee>
        <Marquee reverse><div className="flex gap-4 px-2">{[...PAYOUTS].reverse().map((p) => <Certificate key={p.name + p.amount} p={p} />)}</div></Marquee>
      </div>
    </section>
  )
}

/* ---------------- Why Cera bento (light) ---------------- */
function CoinStack() {
  return (
    <div className="relative h-[170px] w-[170px]">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div key={i} initial={{ y: -40, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.15 * i, type: 'spring', stiffness: 160, damping: 14 }}
          className="absolute left-1/2 h-[46px] w-[150px] -translate-x-1/2 rounded-[50%] border-2 border-lime/70 bg-gradient-to-b from-brand-300 to-brand-700 shadow-[0_10px_25px_rgba(3,43,25,.35)]" style={{ bottom: i * 22 }}>
          <div className="absolute inset-x-3 top-1.5 h-[28px] rounded-[50%] bg-gradient-to-b from-lime/80 to-brand-400 text-center text-[18px] font-black leading-[28px] text-brand-900">₦</div>
        </motion.div>
      ))}
    </div>
  )
}

function Why() {
  return (
    <section className="bg-white py-24 sm:py-32">
      <div className="wrap">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Label>Why Cera</Label></Reveal>
          <Reveal delay={0.05}><Title a="Every firm says trust us." b="We'd rather you check." className="mt-4" /></Reveal>
        </div>
        <Stagger className="mt-14 grid gap-4 lg:grid-cols-6">
          <motion.div variants={item} className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-900 p-8 text-white lg:col-span-3">
            <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,.2)_1px,transparent_1px)] [background-size:20px_20px]" />
            <div className="relative grid items-end gap-6 sm:grid-cols-[1fr_auto]">
              <div>
                <h3 className="text-[30px] font-black leading-tight tracking-tight">Paid in <span className="text-lime">24 hours</span>, straight to your bank.</h3>
                <p className="mt-3 max-w-sm text-[15px] text-white/75">Request any business day. GTBank, Access, Zenith, OPay, Kuda, Moniepoint or USDT. Late? We add ₦50,000 to your payout.</p>
              </div>
              <CoinStack />
            </div>
          </motion.div>
          <motion.div variants={item} className="relative overflow-hidden rounded-[28px] bg-night p-8 text-white lg:col-span-3">
            <h3 className="text-[30px] font-black leading-tight tracking-tight">Keep up to <span className="text-lime">90%</span> of every win.</h3>
            <p className="mt-3 max-w-sm text-[15px] text-white/65">Start at 80% and climb to 90% as you scale. No tier maze, the split is on the price card.</p>
            <div className="mt-8 space-y-3">
              {[['You', 90, 'bg-lime'], ['Cera', 10, 'bg-white/20']].map(([l, v, c]) => (
                <div key={l} className="flex items-center gap-3">
                  <span className="w-12 text-[13px] text-dim">{l}</span>
                  <div className="h-10 flex-1 overflow-hidden rounded-xl bg-white/[.05]"><motion.div className={`flex h-full items-center justify-end rounded-xl pr-3 text-[14px] font-black text-ink ${c}`} initial={{ width: 0 }} whileInView={{ width: `${v}%` }} viewport={{ once: true }} transition={{ duration: 1.2, ease }}>{v}%</motion.div></div>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div variants={item} className="rounded-[28px] border border-line bg-mist p-8 lg:col-span-2">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-card"><img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-8 w-8" /></span>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-card"><img src="/brand/partners/ctrader-icon.svg" alt="" className="h-8 w-8" /></span>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-night shadow-card"><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-8 w-8" /></span>
            </div>
            <h3 className="mt-6 text-[22px] font-black tracking-tight">Trade where you already trade</h3>
            <p className="mt-2 text-[15px] text-ink-3">MT5 or cTrader for forex. Hyperliquid for crypto perps. No new terminal to learn.</p>
          </motion.div>
          <motion.div variants={item} className="rounded-[28px] border border-line bg-mist p-8 lg:col-span-2">
            <div className="space-y-2">
              {['News trading allowed', 'Hold over weekends', 'EAs and bots welcome', 'No time limits'].map((t, i) => (
                <motion.div key={t} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-[14px] font-medium shadow-card"><Check size={16} className="text-brand-500" />{t}</motion.div>
              ))}
            </div>
            <h3 className="mt-6 text-[22px] font-black tracking-tight">Rules you can read in 60 seconds</h3>
          </motion.div>
          <motion.div variants={item} className="rounded-[28px] border border-line bg-mist p-8 lg:col-span-2">
            <div className="flex h-[100px] items-end gap-2">
              {[40, 55, 70, 85, 100].map((h, i) => (
                <motion.div key={i} initial={{ height: 0 }} whileInView={{ height: h }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.8, ease }} className={`w-9 rounded-xl ${i === 4 ? 'bg-lime' : 'bg-brand-500'}`} style={{ opacity: 0.5 + i * 0.12 }} />
              ))}
            </div>
            <h3 className="mt-6 text-[22px] font-black tracking-tight">Scale to ₦50M</h3>
            <p className="mt-2 text-[15px] text-ink-3">Hit 10% over three payout cycles and your balance grows 25%. Again and again.</p>
          </motion.div>
        </Stagger>
      </div>
    </section>
  )
}

/* ---------------- Steps ---------------- */
function Steps() {
  const steps = [
    [Zap, 'Pick and pay', 'Choose forex or crypto, a model and a naira size. Pay by card, transfer or USDT. Login lands in minutes.'],
    [Clock3, 'Pass on your clock', 'Hit the target on MT5, cTrader or Hyperliquid. No time limit. News, weekends and bots allowed.'],
    [Wallet, 'Get paid', 'Request a payout every 14 days. Reviewed in under 24 hours, sent to your bank with a certificate.'],
  ]
  return (
    <section className="bg-mist/70 py-24 sm:py-32">
      <div className="wrap">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Label>How it works</Label></Reveal>
          <Reveal delay={0.05}><Title a="From sign up" b="to paid in three steps." className="mt-4" /></Reveal>
        </div>
        <Stagger className="relative mt-14 grid gap-4 md:grid-cols-3">
          {steps.map(([I, t, b], i) => (
            <motion.div key={t} variants={item} className="relative rounded-[28px] border border-line bg-white p-7 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-night text-lime shadow-glow"><I size={24} /></span>
                <span className="num text-[48px] font-black leading-none text-ink/[.06]">0{i + 1}</span>
              </div>
              <h3 className="mt-6 text-[22px] font-black tracking-tight">{t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{b}</p>
            </motion.div>
          ))}
        </Stagger>
        <div className="mt-10 text-center"><Link to="/challenges" className="btn btn-lg btn-dark font-bold">Start your challenge <ArrowRight size={18} /></Link></div>
      </div>
    </section>
  )
}

/* ---------------- Compare ---------------- */
function Compare() {
  const rows = [
    ['Account currency', 'Naira', 'US dollars'],
    ['Crypto perps on Hyperliquid', true, false],
    ['Payout to Nigerian bank', 'Under 24 hours', '3 to 14 days'],
    ['Late payout guarantee', '₦50,000 added', false],
    ['Max profit split', '90%', '80%'],
    ['Time limit', 'None', '30 days'],
    ['Fee refunded', true, 'Sometimes'],
  ]
  const cell = (v, good) => (v === true ? <Check size={18} className="mx-auto text-brand-500" /> : v === false ? <XIcon size={18} className="mx-auto text-ink/25" /> : <span className={good ? 'font-bold text-ink' : 'text-ink-3'}>{v}</span>)
  return (
    <section className="bg-white py-24 sm:py-32">
      <div className="wrap max-w-4xl">
        <div className="text-center">
          <Reveal><Label>Compare</Label></Reveal>
          <Reveal delay={0.05}><Title a="Cera vs" b="the typical prop firm." className="mt-4" /></Reveal>
        </div>
        <Reveal delay={0.1} className="mt-12 overflow-hidden rounded-[28px] border border-line">
          <table className="w-full text-[14px] sm:text-[15px]">
            <thead><tr><th className="p-3 text-left font-medium text-ink-4 sm:p-4" /><th className="bg-night p-3 text-white sm:p-4"><span className="flex items-center justify-center gap-2 font-black"><Mark size={22} />Cera</span></th><th className="p-3 font-medium text-ink-3 sm:p-4">Typical firm</th></tr></thead>
            <tbody>
              {rows.map(([l, a, b]) => (
                <tr key={l} className="border-t border-line">
                  <td className="p-3 text-ink-2 sm:p-4">{l}</td>
                  <td className="bg-brand-50/60 p-3 text-center sm:p-4">{cell(a, true)}</td>
                  <td className="p-3 text-center sm:p-4">{cell(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------- Final CTA ---------------- */
function Final() {
  return (
    <section className="relative overflow-hidden bg-night py-28 text-center text-white sm:py-40">
      <div className="night-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,#000_10%,transparent_65%)]" />
      <div className="absolute left-1/2 top-1/2 h-[500px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/25 blur-[140px]" />
      {[['btc', 'left-[8%] top-[22%]', 64], ['eth', 'right-[10%] top-[18%]', 52], ['hype', 'left-[16%] bottom-[18%]', 48], ['sol', 'right-[16%] bottom-[22%]', 44]].map(([c, pos, s], i) => (
        <div key={c} className={`absolute hidden animate-floaty sm:block ${pos}`} style={{ animationDelay: `${-i * 1.5}s` }}><Coin sym={c} size={s} className="drop-shadow-[0_20px_40px_rgba(0,0,0,.6)]" /></div>
      ))}
      <div className="wrap relative">
        <Reveal><h2 className="h-mega">Your move.</h2></Reveal>
        <Reveal delay={0.1}><p className="mx-auto mt-6 max-w-lg text-[18px] text-white/60">Forex or crypto. ₦200K to ₦10M. Paid in naira. Start today with 20% off.</p></Reveal>
        <Reveal delay={0.15} className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/challenges" className="btn btn-lg btn-lime font-bold">Get funded <ArrowRight size={18} /></Link>
          <Link to="/rules" className="btn btn-lg border border-white/15 text-white hover:bg-white/10">Read the rules</Link>
        </Reveal>
        <Reveal delay={0.2} className="mt-10 flex items-center justify-center gap-2 text-[13px] text-white/50"><ShieldCheck size={16} className="text-lime" />Simulated accounts · KYC protected payouts · Built in Lagos</Reveal>
      </div>
    </section>
  )
}

export default function Home() {
  const faq = [...FAQ.General.slice(0, 2), ...FAQ.Challenges.slice(0, 2), ...FAQ.Payouts.slice(0, 2)]
  return (
    <>
      <Hero />
      <PlatformStrip />
      <Build />
      <TwoMarkets />
      <PayoutWall />
      <Why />
      <Steps />
      <Compare />
      <section className="bg-mist/70 py-24 sm:py-32">
        <div className="wrap">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal><Label>Traders</Label></Reveal>
            <Reveal delay={0.05}><Title a="Funded traders," b="in their words." className="mt-4" /></Reveal>
          </div>
          <div className="mt-14"><Testimonials /></div>
        </div>
      </section>
      <section className="bg-white py-24 sm:py-32">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <Reveal><Label>FAQ</Label></Reveal>
            <Reveal delay={0.05}><Title a="Questions," b="answered." className="mt-4" /></Reveal>
            <Reveal delay={0.1}><Link to="/faq" className="btn btn-md btn-ghost mt-8">All FAQs <ArrowRight size={16} /></Link></Reveal>
          </div>
          <Reveal delay={0.1}><FaqList items={faq} /></Reveal>
        </div>
      </section>
      <Final />
    </>
  )
}
