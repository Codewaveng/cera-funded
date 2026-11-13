import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BadgeCheck, Search, Landmark, ShieldCheck, Clock3, ArrowRight, Check, X } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Reveal, Stagger, item, Counter } from '../components/motion'
import { Coin, Pair } from '../components/Icons'
import Flag from '../components/Flag'
import { Mark } from '../components/Logo'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../lib/auth'
import { naira } from '../data/plans'

function Cert({ p }) {
  return (
    <motion.div variants={item} whileHover={{ y: -4 }} className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-900 to-night p-5 text-white">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-lime/15 blur-2xl" />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-2 text-[12px] font-bold"><Mark size={20} />cera funded</span>
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px]"><img src={p.market === 'crypto' ? '/brand/partners/hyperliquid-mark.svg' : '/brand/partners/metatrader5-sign.svg'} alt="" className="h-3.5 w-3.5" />{p.market === 'crypto' ? 'Crypto' : 'Forex'}</span>
      </div>
      <div className="relative mt-6 text-[10.5px] font-bold uppercase tracking-[0.2em] text-lime">Payout certificate</div>
      <div className="num relative mt-1 text-[30px] font-black tracking-tight">{naira(p.amount)}</div>
      <div className="relative mt-1 flex items-center gap-2 text-[13px] text-white/70"><Flag cc={p.country} size={16} />{p.name}</div>
      <div className="relative mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-white/45">
        <span>{p.plan}</span>
        {p.certificate && <Link to={`/verify/${p.certificate}`} className="num flex items-center gap-1 hover:text-lime"><BadgeCheck size={13} className="text-lime" />{p.certificate}</Link>}
      </div>
    </motion.div>
  )
}

export default function Payouts() {
  const nav = useNavigate()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const { data } = useApi('/payouts/recent', { poll: 60000 })
  const all = data?.payouts || []
  const list = all.filter((p) => tab === 'all' || p.market === tab)
  const week = all.filter((p) => Date.now() - new Date(p.date) < 7 * 864e5)
  return (
    <>
      <PageHero eyebrow="Payouts" title="Paid in naira. Reviewed in under 24 hours." sub="Every approved payout gets a certificate with its own ID and QR code. Check any of them below.">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line text-left">
          {[[week.reduce((s, p) => s + p.amount, 0), '₦', 'Paid this week'], [all.length, '', 'Recent payouts'], [null, '', 'Review target']].map(([v, p, l]) => (
            <div key={l} className="bg-white px-5 py-4">
              <div className="text-[12px] text-ink-4">{l}</div>
              {v === null ? <span className="num text-[22px] font-black">Under 24h</span> : <Counter value={v} prefix={p} className="text-[22px] font-black" />}
            </div>
          ))}
        </div>
      </PageHero>

      <section className="bg-night py-16 text-white sm:py-20">
        <div className="wrap">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <span className="eyebrow text-lime">Verified payouts</span>
              <h2 className="h-section mt-3">Real traders. <span className="text-white/35">Real naira.</span></h2>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/verify/${q.trim().toUpperCase()}`) }} className="glass flex w-full max-w-md items-center gap-2 rounded-2xl p-2">
              <Search size={18} className="ml-2 text-white/40" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paste a certificate ID" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-white/30 focus:outline-none" />
              <button className="btn btn-md btn-lime font-bold">Verify</button>
            </form>
          </div>
          <div className="mt-8 flex gap-1 rounded-full bg-white/[.06] p-1 text-[13px] font-bold sm:w-fit">
            {[['all', 'All'], ['forex', 'Forex'], ['crypto', 'Crypto']].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`relative flex-1 rounded-full px-5 py-2 sm:flex-none ${tab === k ? 'text-ink' : 'text-white/60'}`}>
                {tab === k && <motion.span layoutId="po-tab" className="absolute inset-0 rounded-full bg-lime" />}<span className="relative">{l}</span>
              </button>
            ))}
          </div>
          {list.length ? (
            <Stagger key={tab} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {list.map((p, i) => <Cert key={(p.certificate || '') + i} p={p} />)}
            </Stagger>
          ) : (
            <div className="mt-6 rounded-3xl border border-dashed border-white/15 px-6 py-14 text-center">
              <BadgeCheck className="mx-auto text-lime" size={32} />
              <div className="mt-3 text-[18px] font-black">{data ? 'The first payouts land here' : 'Loading payouts'}</div>
              <p className="mx-auto mt-1 max-w-md text-[14px] text-white/50">Every approved payout is published here with its certificate ID, the moment our risk desk signs it off.</p>
            </div>
          )}
          <p className="mt-6 text-[12.5px] text-white/35">Names shortened for privacy. Live feed from approved payouts.</p>
        </div>
      </section>

      <section className="wrap grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-2">
        <Reveal className="relative mx-auto w-full max-w-[420px]">
          <div className="absolute inset-6 -z-10 rounded-[40px] bg-brand-400/40 blur-3xl" />
          <img src="/brand/marketing/ig-payout.png" alt="Cera Funded payout certificate" className="w-full rounded-[28px] shadow-lift" loading="lazy" />
        </Reveal>
        <div>
          <SectionHead eyebrow="Payout certificates" title="Every payout, a certificate worth sharing." sub="Download it from your dashboard and post it straight to Instagram, X or WhatsApp Status. Anyone can verify it with the ID." />
          <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
            <Link to="/challenges" className="btn btn-md btn-dark font-bold">Get funded <ArrowRight size={16} /></Link>
            <Link to="/media-kit" className="btn btn-md btn-ghost">Brand and media kit</Link>
          </Reveal>
        </div>
      </section>

      <section className="bg-mist/70 py-20 sm:py-24">
        <div className="wrap">
          <SectionHead eyebrow="How you get paid" title="Your money, your rail." />
          <Stagger className="mt-12 grid gap-4 md:grid-cols-3">
            <motion.div variants={item} className="card p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#F37021]/10 text-[#F37021]"><Landmark size={22} /></span>
              <h3 className="mt-5 text-[20px] font-black tracking-tight">Any Nigerian bank</h3>
              <p className="mt-2 text-[15px] text-ink-3">Naira by instant transfer to GTBank, Access, Zenith, UBA, OPay, Kuda, Moniepoint and more.</p>
            </motion.div>
            <motion.div variants={item} className="card p-6">
              <span className="flex -space-x-2"><Coin sym="usdt" size={44} /><Coin sym="usdc" size={44} /></span>
              <h3 className="mt-5 text-[20px] font-black tracking-tight">USDT or USDC</h3>
              <p className="mt-2 text-[15px] text-ink-3">TRC20, ERC20 or Solana at the day’s rate. Usually within an hour of approval.</p>
            </motion.div>
            <motion.div variants={item} className="card p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><ShieldCheck size={22} /></span>
              <h3 className="mt-5 text-[20px] font-black tracking-tight">Your name only</h3>
              <p className="mt-2 text-[15px] text-ink-3">Payouts go only to accounts and wallets in your verified name. No third party transfers.</p>
            </motion.div>
          </Stagger>
          <Reveal className="mt-5 overflow-hidden rounded-[28px] bg-night p-6 text-white sm:p-8">
            <div className="flex items-center gap-2 text-[13px] font-bold text-lime"><Clock3 size={16} />Payout timeline</div>
            <ol className="mt-6 grid gap-6 sm:grid-cols-4">
              {[['Request', 'Any day from your dashboard'], ['Fair play review', 'Under 24 hours'], ['Approved', 'Certificate issued'], ['Paid', 'Same day by bank, 1h by USDT']].map(([s, d], i) => (
                <li key={s}>
                  <div className="flex items-center gap-3">
                    <span className={`grid h-9 w-9 place-items-center rounded-full text-[14px] font-black ${i === 3 ? 'bg-lime text-ink' : 'bg-brand-500 text-white'}`}>{i + 1}</span>
                    {i < 3 && <span className="hidden h-px flex-1 bg-white/15 sm:block" />}
                  </div>
                  <div className="mt-3 text-[16px] font-bold">{s}</div>
                  <div className="text-[13px] text-white/50">{d}</div>
                </li>
              ))}
            </ol>
            <div className="mt-8 rounded-2xl bg-white/[.05] px-4 py-3 text-[14px] text-white/75">Late by even a minute after 24 hours? We add <b className="text-lime">₦50,000</b> to your payout.</div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
