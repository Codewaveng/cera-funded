import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, Minus, ArrowRight } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Segmented } from '../components/PlanPicker'
import Configurator from '../components/Configurator'
import { Reveal, Stagger, item } from '../components/motion'
import { CtaBand } from '../components/sections'
import FaqList from '../components/FaqList'
import { FAQ } from '../data/faq'
import { MARKET_PLANS, SIZES, fmtSize, fmtMoney } from '../data/plans'

const ORDER = ['two-step', 'one-step', 'instant']
const COMPARE = [
  ['Evaluation phases', '2', '1', 'None'],
  ['Profit target', '8% then 5%', '10%', 'None'],
  ['Daily loss', '5%', '4%', '3%'],
  ['Max loss', '10% static', '6% trailing', '6% trailing'],
  ['Profit split', '80 to 90%', '80 to 90%', '70 to 80%'],
  ['First payout', 'Day 14', 'Day 14', 'Day 7'],
  ['News trading', true, true, false],
  ['Weekend holding', true, true, true],
  ['EAs allowed', true, true, true],
  ['Fee refund', true, true, false],
  ['Scaling plan', true, true, true],
]

const Cell = ({ v }) => (v === true ? <Check size={18} className="mx-auto text-brand-500" /> : v === false ? <Minus size={18} className="mx-auto text-ink-4" /> : <span>{v}</span>)

export default function Challenges() {
  const [mkt, setMkt] = useState('forex')
  const PLANS = MARKET_PLANS[mkt]
  const PLAN_ORDER = ORDER
  return (
    <>
      <PageHero eyebrow="Challenges & pricing" title="One fee. Clear rules. Up to ₦10M." sub="Forex on MT5 and cTrader, crypto perps on Hyperliquid. Naira accounts from ₦200K to ₦10M, unlimited time, payouts to your Nigerian bank in under 24 hours." />
      <section className="bg-night py-12 sm:py-16"><div className="wrap"><Reveal><Configurator /></Reveal></div></section>

      <section className="bg-mist/60 py-20 sm:py-28">
        <div className="wrap">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHead eyebrow="Price list" title="Every size, every plan." sub="List prices in naira. Launch code CERA20 takes 20% off at checkout." />
            <Reveal><Segmented id="pl-mkt" size="sm" options={[['forex', 'Forex'], ['crypto', 'Crypto']]} value={mkt} onChange={setMkt} /></Reveal>
          </div>
          <Reveal delay={0.1} className="mt-10 overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full min-w-[640px] text-[15px]">
              <thead>
                <tr className="border-b border-line text-left text-[13px] text-ink-4">
                  <th className="px-5 py-4 font-medium">Account</th>
                  {PLAN_ORDER.map((k) => <th key={k} className="px-5 py-4 text-center font-medium">{PLANS[k].name}</th>)}
                </tr>
              </thead>
              <tbody>
                {SIZES.map((s) => (
                  <tr key={s} className="border-b border-line last:border-0 hover:bg-mist/60">
                    <td className="num px-5 py-4 font-semibold">{fmtSize(s)}</td>
                    {PLAN_ORDER.map((k) => (
                      <td key={k} className="px-5 py-4 text-center">
                        <Link to={`/dashboard/new-challenge?market=${mkt}&plan=${k}&size=${s}`} className="num inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition hover:bg-brand-50 hover:text-brand-700">
                          {fmtMoney(PLANS[k].prices[s])}
                        </Link>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </div>
      </section>

      <section className="wrap py-20 sm:py-28">
        <SectionHead center eyebrow="Compare" title="Side by side." />
        <Reveal delay={0.1} className="mt-12 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-[15px]">
            <thead>
              <tr className="bg-mist/70 text-[14px]">
                <th className="px-5 py-4 text-left font-medium text-ink-3">Feature</th>
                {ORDER.map((k, i) => (
                  <th key={k} className={`px-5 py-4 text-center font-semibold ${i === 0 ? 'bg-brand-50 text-brand-700' : ''}`}>{MARKET_PLANS.forex[k].name}{i === 0 && <span className="ml-2 chip bg-brand-500 py-0.5 text-[10.5px] text-white">Popular</span>}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([f, ...vals]) => (
                <tr key={f} className="border-t border-line">
                  <td className="px-5 py-3.5 text-ink-3">{f}</td>
                  {vals.map((v, i) => <td key={i} className={`px-5 py-3.5 text-center font-medium ${i === 0 ? 'bg-brand-50/50' : ''}`}><Cell v={v} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </section>

      <section className="bg-night py-20 text-white sm:py-28">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="eyebrow text-lime">Scaling plan</span>
            <h2 className="h-section mt-4">Grow to ₦50M without a new challenge.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-white/65">Make 10% across three payout cycles with at least two paid out, and we add 25% to your balance and lift your split to 90%. Repeat until you reach ₦50M.</p>
            <Link to="/rules#scaling" className="btn btn-md btn-lime mt-8">Scaling rules <ArrowRight size={16} /></Link>
          </div>
          <Stagger className="flex items-end gap-3 sm:gap-4">
            {[['10M', '80%'], ['12.5M', '85%'], ['15.6M', '90%'], ['19.5M', '90%'], ['24.4M', '90%']].map(([v, s], i) => (
              <motion.div key={v} variants={item} className="flex flex-1 flex-col items-center gap-2">
                <span className="num text-[13px] text-white/60">{s}</span>
                <motion.div initial={{ height: 0 }} whileInView={{ height: 40 + i * 42 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full rounded-xl ${i === 4 ? 'bg-lime' : 'bg-brand-500'}`} style={{ opacity: 0.55 + i * 0.1 }} />
                <span className="num text-[12px] font-semibold sm:text-[13px]">₦{v}</span>
              </motion.div>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="wrap max-w-4xl py-20 sm:py-28">
        <SectionHead center eyebrow="FAQ" title="Before you buy." />
        <Reveal delay={0.1} className="mt-10"><FaqList items={FAQ.Challenges} /></Reveal>
      </section>
      <CtaBand />
    </>
  )
}
