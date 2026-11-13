import { motion } from 'framer-motion'
import { Check, X, AlertTriangle } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Reveal, Stagger, item } from '../components/motion'
import { CtaBand } from '../components/sections'

const CORE = [
  ['Daily loss limit', 'Your equity may not fall below the day’s starting balance minus the daily limit (5% on 2 Step, 4% on 1 Step, 3% on Instant). The day resets at 00:00 WAT (Lagos time). Floating losses count.'],
  ['Max loss', '2 Step uses a static 10% from the starting balance. 1 Step and Instant use a 6% trailing limit that follows your highest closed balance until it reaches the starting balance, then locks.'],
  ['Profit target', 'Closed profit must reach the target: 8% in Phase 1 and 5% in Phase 2 on 2 Step, 10% on 1 Step. Instant has no target.'],
  ['Minimum trading days', 'Trade on at least 3 separate days per phase. A trading day is any day you open a position.'],
  ['Inactivity', 'Place at least one trade every 30 days or the account is closed as inactive.'],
  ['Consistency (Instant only)', 'Your best single day may not exceed 20% of total profit at payout time. If it does, keep trading until it is under 20%.'],
]

const ALLOWED = ['News trading (2 Step, 1 Step)', 'Holding overnight and over weekends', 'Expert advisors you own or license', 'Trading crypto 24/7', 'Hedging within a single account', 'Scalping with holds over 60 seconds']
const BANNED = ['Latency or tick arbitrage', 'Hedging across accounts or firms', 'Copy trading other traders’ accounts', 'Account sharing or third party passing', 'Exploiting platform errors or off market prices', 'Gap grabbing high impact news with max lot']

export default function Rules() {
  return (
    <>
      <PageHero eyebrow="Trading rules" title="The rules, without the fine print." sub="Everything that can end an account is on this page. Your dashboard shows every limit live, so you always know your room." />
      <section className="wrap py-20 sm:py-24">
        <SectionHead eyebrow="Core objectives" title="Six rules that matter." />
        <Stagger className="mt-12 grid gap-4 md:grid-cols-2">
          {CORE.map(([t, b], i) => (
            <motion.div key={t} variants={item} className="card p-6">
              <div className="flex items-center gap-3">
                <span className="num grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-[13px] font-semibold text-brand-700">{i + 1}</span>
                <h3 className="text-[18px] font-semibold">{t}</h3>
              </div>
              <p className="mt-3 text-[15px] leading-7 text-ink-3">{b}</p>
            </motion.div>
          ))}
        </Stagger>
      </section>

      <section className="bg-mist/60 py-20 sm:py-24">
        <div className="wrap">
          <SectionHead eyebrow="Daily loss, visualised" title="How the daily limit is measured." sub="Example: 2 Step ₦5M account. You start the day at ₦5,200,000 balance." />
          <Reveal delay={0.1} className="card mt-10 p-6 sm:p-8">
            <div className="grid gap-6 sm:grid-cols-3">
              {[['Start of day balance', '₦5,200,000', 'text-ink'], ['Daily limit (5% of initial)', '₦250,000', 'text-red-500'], ['Equity floor today', '₦4,950,000', 'text-brand-600']].map(([l, v, c]) => (
                <div key={l}><div className="text-[13px] text-ink-4">{l}</div><div className={`num mt-1 text-[28px] font-semibold ${c}`}>{v}</div></div>
              ))}
            </div>
            <div className="relative mt-8 h-3 rounded-full bg-gradient-to-r from-red-400 via-amber-300 to-brand-400">
              <motion.div initial={{ left: '90%' }} whileInView={{ left: '62%' }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} className="absolute -top-2 h-7 w-1.5 rounded-full bg-ink" />
            </div>
            <div className="mt-3 flex justify-between text-[12.5px] text-ink-4"><span>₦4.95M floor</span><span>Equity now ₦5.1M</span><span>₦5.2M</span></div>
          </Reveal>
        </div>
      </section>

      <section className="wrap grid gap-4 py-20 sm:py-24 md:grid-cols-2">
        <Reveal className="card p-6 sm:p-8">
          <h3 className="flex items-center gap-2 text-xl font-semibold"><span className="grid h-8 w-8 place-items-center rounded-full bg-brand-500 text-white"><Check size={16} /></span>Allowed</h3>
          <ul className="mt-5 space-y-3">{ALLOWED.map((a) => <li key={a} className="flex gap-3 text-[15px] text-ink-2"><Check size={18} className="mt-0.5 shrink-0 text-brand-500" />{a}</li>)}</ul>
        </Reveal>
        <Reveal delay={0.1} className="card p-6 sm:p-8">
          <h3 className="flex items-center gap-2 text-xl font-semibold"><span className="grid h-8 w-8 place-items-center rounded-full bg-red-500 text-white"><X size={16} /></span>Not allowed</h3>
          <ul className="mt-5 space-y-3">{BANNED.map((a) => <li key={a} className="flex gap-3 text-[15px] text-ink-2"><X size={18} className="mt-0.5 shrink-0 text-red-500" />{a}</li>)}</ul>
        </Reveal>
      </section>

      <section id="scaling" className="wrap pb-20 sm:pb-24">
        <Reveal className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
          <div className="flex gap-4">
            <AlertTriangle className="shrink-0 text-amber-600" />
            <div>
              <h3 className="text-lg font-semibold">Scaling plan</h3>
              <p className="mt-2 text-[15px] leading-7 text-ink-2">Reach 10% net profit across three consecutive payout cycles, with at least two payouts processed, and your balance grows by 25%. Your split rises to 90% on the first scale. Maximum combined funded capital is ₦50M per trader.</p>
            </div>
          </div>
        </Reveal>
      </section>
      <CtaBand />
    </>
  )
}
