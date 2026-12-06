import { motion } from 'framer-motion'
import { Check, X, AlertTriangle } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Reveal, Stagger, item } from '../components/motion'
import { CtaBand } from '../components/sections'

const CORE = [
  ['20% trailing drawdown (the one main rule)', 'Every account, evaluation and funded, has one hard rule. The floor starts at 80% of your starting balance and follows your highest equity (floating P&L included) upwards, always 20% of the starting balance below it. It never moves down and never stops. If equity touches or falls below the floor, the account closes immediately.'],
  ['Profit target', '2 Step: 10% in Phase 1, then 8% in Phase 2. 1 Step: 10%. Every step you pass earns a certificate of achievement.'],
  ['No other limits', 'No daily loss limit. No time limit. No minimum trading days. No consistency rule. No inactivity rule.'],
  ['Payouts', 'First payout 14 calendar days after funding, once you are 10% in profit. Then on demand, every 7 days. Split 80%, rising to 90% after 3 successful payouts. Minimum payout ₦5,000. KYC before your first payout.'],
  ['Maximum allocation', 'Up to ₦10,000,000 combined starting balance across all your live accounts.'],
  ['Account failure and bans', 'A drawdown breach closes the account immediately; there are no free resets. Serious violations (below) mean a permanent ban and forfeiture of any pending profits.'],
]

const ALLOWED = ['Scalping, including aggressive scalping', 'News trading', 'Expert advisors (EAs)', 'Holding overnight and over weekends', 'Crypto trading 24/7', 'Any normal trading style']
const BANNED = ['Multiple identities or multi-accounting (one person, one identity)', 'Account passing or sharing, either way', 'Latency arbitrage or HFT exploitation', 'Intentional extreme gambling: martingale or all-in to pass or blow accounts', 'Exploiting platform errors, price feed gaps or glitches', 'Coordinated abuse across multiple accounts']

export default function Rules() {
  return (
    <>
      <PageHero eyebrow="Trading rules" title="The rules, without the fine print." sub="Everything that can end an account is on this page. Your dashboard shows every limit live, so you always know your room." />
      <section className="wrap py-20 sm:py-24">
        <SectionHead eyebrow="Core rules" title="One main rule. Everything else is freedom." />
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
          <SectionHead eyebrow="Trailing drawdown, visualised" title="How the floor follows you." sub="Example: ₦1,000,000 account. The floor is always ₦200,000 (20%) below your highest equity, and it only moves up." />
          <Reveal delay={0.1} className="card mt-10 p-6 sm:p-8">
            <div className="grid gap-6 sm:grid-cols-3">
              {[['Day one floor', '₦800,000', 'text-red-500'], ['Highest equity reached', '₦1,150,000', 'text-ink'], ['Floor now (never goes back down)', '₦950,000', 'text-brand-600']].map(([l, v, c]) => (
                <div key={l}><div className="text-[13px] text-ink-4">{l}</div><div className={`num mt-1 text-[28px] font-semibold ${c}`}>{v}</div></div>
              ))}
            </div>
            <div className="relative mt-8 h-3 rounded-full bg-gradient-to-r from-red-400 via-amber-300 to-brand-400">
              <motion.div initial={{ left: '30%' }} whileInView={{ left: '62%' }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} className="absolute -top-2 h-7 w-1.5 rounded-full bg-ink" />
            </div>
            <div className="mt-3 flex justify-between text-[12.5px] text-ink-4"><span>₦950K floor</span><span>Equity now ₦1.08M</span><span>₦1.15M peak</span></div>
            <p className="mt-5 text-[13.5px] text-ink-3">Floating profit counts: if an open trade lifts equity to a new high, the floor moves up with it, even before you close. Losing trades never pull the floor down.</p>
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
              <h3 className="text-lg font-semibold">Good to know</h3>
              <p className="mt-2 text-[15px] leading-7 text-ink-2">All accounts are simulated. Cera Funded is not a broker and does not accept deposits for trading. Selected funded traders may be invited to trade live capital. We may update these rules with notice; Nigerian law governs our terms.</p>
            </div>
          </div>
        </Reveal>
      </section>
      <CtaBand />
    </>
  )
}
