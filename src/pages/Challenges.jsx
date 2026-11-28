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
  ['Profit target', '10% then 8%', '10%', 'None'],
  ['Drawdown', '20% trailing', '20% trailing', '20% trailing'],
  ['Daily loss limit', false, false, false],
  ['Minimum trading days', false, false, false],
  ['Time limit', false, false, false],
  ['Profit split', '80 to 90%', '80 to 90%', '80 to 90%'],
  ['First payout', 'Day 14 + 10%', 'Day 14 + 10%', 'Day 14 + 10%'],
  ['News trading', true, true, true],
  ['Scalping & EAs', true, true, true],
  ['Weekend holding', true, true, true],
]

const Cell = ({ v }) => (v === true ? <Check size={18} className="mx-auto text-brand-500" /> : v === false ? <Minus size={18} className="mx-auto text-ink-4" /> : <span>{v}</span>)

export default function Challenges() {
  const [mkt, setMkt] = useState('forex')
  const PLANS = MARKET_PLANS[mkt]
  const PLAN_ORDER = ORDER
  return (
    <>
      <PageHero eyebrow="Challenges & pricing" title="One fee. Clear rules. Up to ₦10M." sub="Forex on MetaTrader 5, crypto perps on Hyperliquid. Naira accounts from ₦50K to ₦10M. One rule: a 20% trailing drawdown. No daily limit, no time limit." />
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
                  <th key={k} className={`px-5 py-4 text-center font-semibold ${i === 0 ? 'bg-brand-50 text-brand-700' : ''}`}>{MARKET_PLANS.forex[k].name}{i === 0 && <span className="ml-2 chip bg-brand-500 py-0.5 text-[10.5px] text-white">Lowest fee</span>}</th>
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
            <span className="eyebrow text-lime">Profit split</span>
            <h2 className="h-section mt-4">Keep 80%. Then keep 90%.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-white/65">Your first payout opens 14 days after funding once you are 10% up. After that, withdraw on demand every 7 days. Three successful payouts lift your split to 90%. Hold up to ₦10M across your accounts.</p>
            <Link to="/rules" className="btn btn-md btn-lime mt-8">Read the rules <ArrowRight size={16} /></Link>
          </div>
          <Stagger className="flex items-end gap-3 sm:gap-4">
            {[['Payout 1', '80%'], ['Payout 2', '80%'], ['Payout 3', '80%'], ['Payout 4', '90%'], ['Payout 5+', '90%']].map(([v, s], i) => (
              <motion.div key={v} variants={item} className="flex flex-1 flex-col items-center gap-2">
                <span className="num text-[13px] text-white/60">{s}</span>
                <motion.div initial={{ height: 0 }} whileInView={{ height: 40 + i * 42 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className={`w-full rounded-xl ${i === 4 ? 'bg-lime' : 'bg-brand-500'}`} style={{ opacity: 0.55 + i * 0.1 }} />
                <span className="num text-[12px] font-semibold sm:text-[13px]">{v}</span>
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
