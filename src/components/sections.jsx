import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Quote, Globe2, Clock } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Marquee, Reveal, Stagger, item } from './motion'
import { PAYOUTS, TESTIMONIALS, MARKETS } from '../data/mock'
import { naira } from '../data/plans'
import Flag from './Flag'
import { Mark } from './Logo'
import { Coin, Pair, Metal, MT5, MT5Sign, Logo3P, PayBadges } from './Icons'
import { Segmented } from './PlanPicker'

const TICK = [
  ...MARKETS.crypto.slice(0, 5).map(([s, c, p, ch]) => ({ s, p, ch, icon: <Coin sym={c} size={18} /> })),
  ...MARKETS.forex.slice(0, 5).map(([s, f, p, ch]) => ({ s, p, ch, icon: <Pair flags={f} size={16} /> })),
  ...MARKETS.metals.slice(0, 2).map(([s, l, p, ch]) => ({ s, p, ch, icon: <Metal label={l} size={18} /> })),
].sort((a, b) => a.s.localeCompare(b.s))

export function TickerStrip() {
  return (
    <div className="border-y border-line bg-white py-3">
      <Marquee fast>
        {TICK.map(({ s, p, ch, icon }) => (
          <div key={s} className="flex items-center gap-2.5 px-3 text-[13.5px]">
            {icon}
            <span className="font-semibold">{s}</span>
            <span className="num text-ink-3">{p}</span>
            <span className={`num font-medium ${ch > 0 ? 'text-brand-600' : ch < 0 ? 'text-red-500' : 'text-ink-4'}`}>{ch > 0 ? '+' : ''}{ch.toFixed(2)}%</span>
            <span className="ml-3 h-1 w-1 rounded-full bg-line" />
          </div>
        ))}
      </Marquee>
    </div>
  )
}

const marketIcon = (m) => {
  const c = MARKETS.crypto.find((x) => x[0] === m)
  if (c) return <Coin sym={c[1]} size={16} />
  const f = MARKETS.forex.find((x) => x[0] === m)
  if (f) return <Pair flags={f[1]} size={14} />
  return <Metal label={m === 'XAUUSD' ? 'Gold' : 'Index'} size={16} />
}

export function PayoutCard({ p }) {
  return (
    <div className="card w-[270px] shrink-0 p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flag cc={p.country} size={20} />
          <div className="leading-tight">
            <div className="text-[14px] font-medium">{p.name}</div>
            <div className="text-[11.5px] text-ink-4">{p.city}</div>
          </div>
        </div>
        <BadgeCheck size={18} className="text-brand-500" />
      </div>
      <div className="num mt-4 text-[26px] font-semibold tracking-tight">{naira(p.amount)}</div>
      <div className="mt-1 flex items-center justify-between text-[12.5px] text-ink-4">
        <span>{p.plan}</span>
        <span className="flex items-center gap-1">{marketIcon(p.market)}{p.market}</span>
      </div>
    </div>
  )
}

export function PayoutMarquee() {
  return (
    <div className="space-y-4">
      <Marquee>{PAYOUTS.map((p) => <PayoutCard key={p.name + p.amount} p={p} />)}</Marquee>
      <Marquee reverse>{[...PAYOUTS].reverse().map((p) => <PayoutCard key={p.name + p.amount} p={p} />)}</Marquee>
    </div>
  )
}

export function Testimonials() {
  return (
    <Stagger className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
      {TESTIMONIALS.map((t) => (
        <motion.figure key={t.name} variants={item} className="card break-inside-avoid p-6 transition hover:shadow-lift">
          <Quote size={22} className="text-brand-500" />
          <blockquote className="mt-4 text-[15.5px] leading-7 text-ink-2">{t.quote}</blockquote>
          <figcaption className="mt-6 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-lime-soft text-[14px] font-semibold text-brand-800">
              {t.name.split(' ').map((w) => w[0]).join('')}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[14px] font-semibold">{t.name} <Flag cc={t.country} size={15} /></div>
              <div className="text-[12.5px] text-ink-4">{t.role}</div>
            </div>
          </figcaption>
        </motion.figure>
      ))}
    </Stagger>
  )
}

/* ---------- Markets: forex + crypto ---------- */
export function Markets() {
  const [tab, setTab] = useState('crypto')
  const rows = tab === 'crypto' ? MARKETS.crypto : tab === 'forex' ? MARKETS.forex : MARKETS.metals
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.25fr]">
      <div>
        <Reveal><span className="eyebrow"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" />Markets</span></Reveal>
        <Reveal delay={0.05}><h2 className="h-section mt-4">Forex <span className="text-brand-600">and</span> crypto. One account.</h2></Reveal>
        <Reveal delay={0.1}><p className="lead mt-4">Trade EURUSD at 9am and BTC on Sunday night. 40+ forex pairs, gold, indices and 30+ crypto pairs share one naira balance and one set of rules.</p></Reveal>
        <Reveal delay={0.15} className="mt-8 grid grid-cols-3 gap-3">
          {[['40+', 'Forex pairs', <Pair key="p" flags={['gb', 'jp']} size={22} />], ['30+', 'Crypto pairs', <span key="c" className="flex -space-x-2"><Coin sym="btc" size={22} /><Coin sym="eth" size={22} /><Coin sym="sol" size={22} /></span>], ['24/7', 'Crypto hours', <Clock key="k" size={22} className="text-brand-600" />]].map(([v, l, ic]) => (
            <div key={l} className="card p-4">
              {ic}
              <div className="num mt-3 text-[22px] font-semibold">{v}</div>
              <div className="text-[12.5px] text-ink-4">{l}</div>
            </div>
          ))}
        </Reveal>
        <Reveal delay={0.2} className="mt-6 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
          {['btc', 'eth', 'sol', 'xrp', 'bnb', 'doge', 'ada', 'ltc', 'link', 'avax', 'dot', 'trx'].map((c) => <Coin key={c} sym={c} size={26} className="transition hover:-translate-y-0.5" />)}
          <span className="ml-1">+ more</span>
        </Reveal>
      </div>
      <Reveal delay={0.1} className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line p-3 sm:p-4">
          <Segmented id="mkt" size="sm" options={[['crypto', 'Crypto'], ['forex', 'Forex'], ['metals', 'Gold & indices']]} value={tab} onChange={setTab} />
          <span className="hidden items-center gap-1.5 text-[12px] text-ink-4 sm:flex"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-brand-500" />Indicative</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="divide-y divide-line">
            {rows.map(([s, icon, p, ch], i) => (
              <motion.div key={s} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex items-center gap-3 px-4 py-3 hover:bg-mist/60">
                {tab === 'crypto' ? <Coin sym={icon} size={28} /> : tab === 'forex' ? <Pair flags={icon} size={24} /> : <Metal label={icon} size={28} />}
                <div className="flex-1">
                  <div className="text-[14.5px] font-semibold">{s}</div>
                  <div className="text-[12px] text-ink-4">{tab === 'crypto' ? 'Crypto CFD · 24/7' : tab === 'forex' ? 'Forex · 24/5' : icon}</div>
                </div>
                <svg width="64" height="22" viewBox="0 0 64 22" className="hidden sm:block">
                  <path d={`M0 ${ch > 0 ? 18 : 6} ${Array.from({ length: 8 }, (_, k) => `L${(k + 1) * 8} ${11 + Math.sin(k * 1.7 + i) * 5 + (ch > 0 ? -k : k) * 0.9}`).join(' ')}`} fill="none" stroke={ch >= 0 ? '#0FB863' : '#EF4444'} strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <div className="w-24 text-right">
                  <div className="num text-[14px] font-medium">{p}</div>
                  <div className={`num text-[12px] font-medium ${ch >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{ch > 0 ? '+' : ''}{ch.toFixed(2)}%</div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      </Reveal>
    </div>
  )
}

/* ---------- Platforms with official logos ---------- */
const PLATFORMS = [
  { name: 'MetaTrader 5', logo: <MT5 className="h-8" />, sign: <MT5Sign size={44} />, desc: 'The industry standard. EAs, custom indicators and one-click trading on desktop, web and mobile.' },
  { name: 'Hyperliquid', logo: <img src="/brand/partners/hyperliquid-logo-dark.svg" alt="Hyperliquid" className="h-7 w-auto" />, sign: <img src="/brand/partners/hyperliquid-mark.svg" alt="" width={44} height={44} className="rounded-xl bg-night p-1.5" />, desc: 'Crypto perpetuals on live Hyperliquid prices, right inside your Cera dashboard. BTC, ETH, SOL and more, 24/7.' },
  { name: 'Cera Web', logo: <span className="flex items-center gap-2 text-[22px] font-bold tracking-tight">cera <span className="font-normal text-brand-600">web</span></span>, sign: <Mark size={44} />, desc: 'Our own browser terminal with your naira risk limits drawn live on the chart. Nothing to install.' },
]

export function Platforms() {
  return (
    <Stagger className="grid gap-4 md:grid-cols-3">
      {PLATFORMS.map((p) => (
        <motion.div key={p.name} variants={item} className="card group relative overflow-hidden p-6 transition hover:-translate-y-1 hover:shadow-lift">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-100 opacity-0 blur-2xl transition group-hover:opacity-100" />
          <div className="relative flex items-center justify-between">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-mist ring-1 ring-line">{p.sign}</div>
            <span className="chip bg-brand-50 text-brand-700">Available</span>
          </div>
          <div className="relative mt-6 flex h-9 items-center">{p.logo}</div>
          <p className="relative mt-3 text-[15px] leading-relaxed text-ink-3">{p.desc}</p>
          <div className="relative mt-5 flex items-center gap-3 text-ink-4">
            <Logo3P name="apple" size={18} className="opacity-60" />
            <Logo3P name="android" size={18} className="opacity-70" />
            <Globe2 size={18} />
            <span className="text-[12px]">Desktop · Web · iOS · Android</span>
          </div>
        </motion.div>
      ))}
    </Stagger>
  )
}

/* ---------- Pay & get paid strip ---------- */
export function PaymentStrip() {
  return (
    <section className="wrap pb-6">
      <Reveal className="card flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-[15px] font-semibold">Pay in naira. Get paid in naira.</div>
          <div className="mt-1 text-[13.5px] text-ink-3">Card, bank transfer or crypto at checkout. Payouts land in any Nigerian bank.</div>
        </div>
        <PayBadges />
      </Reveal>
    </section>
  )
}

/* ---------- Promo banner (uses generated marketing art) ---------- */
export function PromoBanner() {
  return (
    <section className="wrap py-10">
      <Reveal>
        <Link to="/challenges" className="group relative block overflow-hidden rounded-[24px] shadow-lift">
          <picture>
            <source media="(max-width: 640px)" srcSet="/brand/marketing/web-promo-mobile.png" />
            <img src="/brand/marketing/web-promo.png" alt="Launch offer: 20% off every challenge with code CERA20" className="w-full transition duration-700 group-hover:scale-[1.015]" loading="lazy" />
          </picture>
        </Link>
      </Reveal>
    </section>
  )
}

export function CtaBand() {
  return (
    <section className="wrap py-20 sm:py-28">
      <Reveal>
        <div className="relative overflow-hidden rounded-[28px] bg-brand-950 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
          <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,.18)_1px,transparent_1px)] [background-size:22px_22px]" />
          <div className="absolute -bottom-40 left-1/2 h-80 w-[700px] -translate-x-1/2 rounded-full bg-brand-500/50 blur-[90px]" />
          <div className="absolute left-6 top-8 hidden animate-floaty sm:block"><Coin sym="btc" size={44} /></div>
          <div className="absolute bottom-10 right-10 hidden animate-floaty [animation-delay:-2s] sm:block"><Coin sym="eth" size={40} /></div>
          <div className="absolute right-24 top-10 hidden animate-floaty [animation-delay:-4s] sm:block"><Pair flags={['eu', 'us']} size={32} /></div>
          <div className="absolute bottom-12 left-20 hidden animate-floaty [animation-delay:-3s] sm:block"><Coin sym="sol" size={34} /></div>
          <div className="relative">
            <h2 className="h-section mx-auto max-w-2xl">Your edge, our capital. Start today.</h2>
            <p className="mx-auto mt-4 max-w-xl text-[17px] text-white/70">Pick a plan, get your login in minutes, and trade forex and crypto on up to ₦10,000,000.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/challenges" className="btn btn-lg btn-lime">Get funded from ₦9,500 <ArrowRight size={18} /></Link>
              <Link to="/rules" className="btn btn-lg border border-white/20 text-white hover:bg-white/10">Read the rules</Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
