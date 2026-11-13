import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Trophy } from 'lucide-react'
import { PageHero } from '../components/ui'
import { Segmented } from '../components/PlanPicker'
import { Reveal, Stagger, item } from '../components/motion'
import Flag from '../components/Flag'
import { fmtSize, naira } from '../data/plans'
import { CtaBand } from '../components/sections'
import { useApi } from '../lib/auth'

const medal = ['from-amber-300 to-amber-500', 'from-zinc-200 to-zinc-400', 'from-orange-300 to-orange-500']
const sign = (v) => `${v >= 0 ? '+' : ''}${v}%`

export default function Leaderboard() {
  const [period, setPeriod] = useState('month')
  const { data } = useApi(`/leaderboard?period=${period}`, { poll: 30000 })
  const rows = data?.rows || []
  const top = rows.slice(0, 3)
  return (
    <>
      <PageHero eyebrow="Leaderboard" title="The sharpest traders on Cera." sub="Live ranking of real Cera accounts by gain. Forex on MT5 and crypto on Hyperliquid.">
        <Segmented id="lb" options={[['month', 'Last 30 days'], ['all', 'All time (by profit)']]} value={period} onChange={setPeriod} />
      </PageHero>
      <section className="wrap py-16 sm:py-20">
        {!data ? (
          <div className="grid min-h-[30vh] place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
        ) : !rows.length ? (
          <div className="card flex flex-col items-center gap-3 p-14 text-center">
            <Trophy size={36} className="text-amber-500" />
            <div className="text-[20px] font-black">The board is open</div>
            <p className="max-w-md text-ink-3">Nobody has traded this period yet. Take a challenge and be the first name on it.</p>
            <Link to="/challenges" className="btn btn-md btn-dark mt-2 font-bold">Get funded</Link>
          </div>
        ) : (
          <>
            <Stagger key={period} className="grid gap-4 md:grid-cols-3">
              {[top[1], top[0], top[2]].filter(Boolean).map((r) => (
                <motion.div key={r.rank} variants={item} className={`card relative overflow-hidden p-6 text-center ${r.rank === 1 ? 'border-brand-200 shadow-lift md:-translate-y-4' : ''}`}>
                  {r.rank === 1 && <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-400 via-lime to-brand-500" />}
                  <div className={`mx-auto grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br ${medal[r.rank - 1]} text-white shadow`}><Trophy size={20} /></div>
                  <div className="mt-4 flex items-center justify-center gap-2 text-lg font-bold">{r.name} <Flag cc={r.country} /></div>
                  <div className="text-[13px] text-ink-4">{fmtSize(r.size)} · {r.market === 'crypto' ? 'Crypto' : 'Forex'}</div>
                  <div className={`num mt-4 text-[36px] font-black ${r.gain >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{sign(r.gain)}</div>
                  <div className="num text-[14px] text-ink-3">{naira(r.profit)} profit</div>
                </motion.div>
              ))}
            </Stagger>
            <Reveal className="mt-10 overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[720px] text-[15px]">
                <thead><tr className="bg-mist/70 text-left text-[13px] text-ink-4">
                  {['#', 'Trader', 'Market', 'Account', 'Gain', 'Profit', 'Trades', 'Win rate'].map((h) => <th key={h} className="px-5 py-3.5 font-medium">{h}</th>)}
                </tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rank} className="border-t border-line transition hover:bg-mist/60">
                      <td className="num px-5 py-3.5 font-bold text-ink-4">{r.rank}</td>
                      <td className="px-5 py-3.5 font-medium"><span className="flex items-center gap-2"><Flag cc={r.country} />{r.name}</span></td>
                      <td className="px-5 py-3.5"><span className="flex items-center gap-1.5 text-[13px]"><img src={r.market === 'crypto' ? '/brand/partners/hyperliquid-mark.svg' : '/brand/partners/metatrader5-sign.svg'} alt="" className="h-4 w-4" />{r.market === 'crypto' ? 'Crypto' : 'Forex'}</span></td>
                      <td className="num px-5 py-3.5">{fmtSize(r.size)}</td>
                      <td className={`num px-5 py-3.5 font-bold ${r.gain >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{sign(r.gain)}</td>
                      <td className="num px-5 py-3.5">{naira(r.profit)}</td>
                      <td className="num px-5 py-3.5">{r.trades}</td>
                      <td className="px-5 py-3.5"><div className="flex items-center gap-2"><div className="h-1.5 w-16 rounded-full bg-mist"><div className="h-full rounded-full bg-brand-500" style={{ width: `${r.winRate}%` }} /></div><span className="num text-[13px]">{r.winRate}%</span></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
          </>
        )}
      </section>
      <CtaBand />
    </>
  )
}
