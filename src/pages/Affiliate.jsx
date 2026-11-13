import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Link2, Users, Wallet } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Reveal, Stagger, item } from '../components/motion'
import { CtaBand } from '../components/sections'

const TIERS = [['Starter', '0 to 49 sales', '10%'], ['Pro', '50 to 199 sales', '12.5%'], ['Elite', '200+ sales', '15%']]

export default function Affiliate() {
  const [refs, setRefs] = useState(40)
  const [avg, setAvg] = useState(32000)
  const rate = refs >= 200 ? 0.15 : refs >= 50 ? 0.125 : 0.1
  const monthly = refs * avg * rate
  return (
    <>
      <PageHero eyebrow="Affiliate program" title="Earn up to 15% on every challenge." sub="Share your link with your community. Get paid on every purchase, including resets and repeat buys, for the life of the customer.">
        <Link to="/signup" className="btn btn-lg btn-primary">Become an affiliate <ArrowRight size={18} /></Link>
      </PageHero>
      <section className="wrap py-20 sm:py-24">
        <Stagger className="grid gap-4 md:grid-cols-3">
          {[[Link2, 'Share your link', 'Get a unique link and 10% discount code for your audience.'], [Users, 'They get funded', 'Every challenge they buy is tracked to you for life.'], [Wallet, 'You get paid', 'Withdraw commission weekly to your Nigerian bank or in USDT.']].map(([I, t, b], i) => (
            <motion.div key={t} variants={item} className="card p-6">
              <div className="flex items-center justify-between"><div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500 text-white"><I size={20} /></div><span className="num text-[13px] text-ink-4">0{i + 1}</span></div>
              <h3 className="mt-5 text-[19px] font-semibold">{t}</h3>
              <p className="mt-2 text-[15px] text-ink-3">{b}</p>
            </motion.div>
          ))}
        </Stagger>
      </section>
      <section className="bg-mist/60 py-20 sm:py-24">
        <div className="wrap grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHead eyebrow="Calculator" title="See what your audience is worth." />
            <div className="mt-8 space-y-3">
              {TIERS.map(([n, r, c]) => (
                <div key={n} className={`flex items-center justify-between rounded-xl border px-4 py-3 transition ${rate * 100 === parseFloat(c) ? 'border-brand-500 bg-white shadow-card' : 'border-line'}`}>
                  <span className="font-medium">{n}</span><span className="text-[14px] text-ink-3">{r}</span><span className="num font-semibold text-brand-600">{c}</span>
                </div>
              ))}
            </div>
          </div>
          <Reveal className="card p-6 sm:p-8">
            <label className="block">
              <div className="flex justify-between text-[14px]"><span className="text-ink-3">Referred sales per month</span><span className="num font-semibold">{refs}</span></div>
              <input type="range" min="5" max="300" value={refs} onChange={(e) => setRefs(+e.target.value)} className="mt-3 w-full accent-brand-500" />
            </label>
            <label className="mt-6 block">
              <div className="flex justify-between text-[14px]"><span className="text-ink-3">Average challenge price</span><span className="num font-semibold">₦{avg.toLocaleString()}</span></div>
              <input type="range" min="9500" max="289000" step="500" value={avg} onChange={(e) => setAvg(+e.target.value)} className="mt-3 w-full accent-brand-500" />
            </label>
            <div className="mt-8 rounded-2xl bg-ink p-6 text-white">
              <div className="text-[13px] text-white/60">Estimated monthly commission</div>
              <div className="num mt-1 text-[40px] font-semibold tracking-tight">₦{Math.round(monthly).toLocaleString()}</div>
              <div className="text-[13px] text-lime">{(rate * 100).toFixed(1)}% tier</div>
            </div>
          </Reveal>
        </div>
      </section>
      <section className="wrap py-20 sm:py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHead eyebrow="Ready made creatives" title="Post ready designs for your audience." sub="Launch posts, price lists, promo stories and banners, download and share with your link." />
          <Reveal><Link to="/media-kit" className="btn btn-md btn-ghost">Open media kit <ArrowRight size={16} /></Link></Reveal>
        </div>
        <Stagger className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {['ig-launch', 'ig-markets', 'ig-plans', 'ig-story-promo'].map((n) => (
            <motion.div key={n} variants={item}>
              <Link to="/media-kit" className="group block overflow-hidden rounded-2xl ring-1 ring-line"><img src={`/brand/marketing/${n}.png`} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover object-top transition duration-500 group-hover:scale-[1.04]" /></Link>
            </motion.div>
          ))}
        </Stagger>
      </section>
      <CtaBand />
    </>
  )
}
