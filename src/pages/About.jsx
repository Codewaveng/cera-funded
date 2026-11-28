import { motion } from 'framer-motion'
import { PageHero, SectionHead, BrandIcon } from '../components/ui'
import { Reveal, Stagger, item, Counter } from '../components/motion'
import { CtaBand } from '../components/sections'
import { Mark } from '../components/Logo'

const VALUES = [
  ['shield', 'Fair by design', 'Rules are published, versioned and shown live. If a rule changes, existing accounts keep the rules they bought.'],
  ['bolt', 'Fast, every time', 'Payouts reviewed in under 24 hours, or we tell you exactly why and what we need.'],
  ['globe', 'Built for emerging markets', 'Naira pricing, local bank payouts and support in your timezone. Global traders welcome.'],
  ['chart', 'Data over drama', 'We fund consistency, not lottery tickets. Our rules reward risk management.'],
]

export default function About() {
  return (
    <>
      <PageHero eyebrow="About Cera" title="A prop firm that treats traders like professionals." sub="Cera Funded was started by traders in Lagos who wanted a firm with sharp tools, clear rules and payouts you never have to chase." />
      <section className="wrap grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-2">
        <Reveal>
          <div className="relative aspect-square max-w-[480px] overflow-hidden rounded-[32px] bg-gradient-to-br from-brand-500 to-brand-800">
            <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,.25)_1px,transparent_1px)] [background-size:20px_20px]" />
            {[0.95, 0.72, 0.5].map((s, i) => (
              <motion.div key={s} className="absolute left-1/2 top-1/2 rounded-full border border-white/20" style={{ width: `${s * 100}%`, height: `${s * 100}%`, x: '-50%', y: '-50%' }}
                animate={{ rotate: i % 2 ? -360 : 360 }} transition={{ duration: 40 + i * 10, repeat: Infinity, ease: 'linear' }}>
                <span className="absolute -top-1.5 left-1/2 h-3 w-3 rounded-full bg-lime" />
              </motion.div>
            ))}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl"><Mark size={120} /></div>
          </div>
        </Reveal>
        <div>
          <SectionHead eyebrow="Our story" title="Why “Cera”?" />
          <Reveal delay={0.1}>
            <p className="lead mt-5">Cera comes from the idea of a seal, a mark of trust pressed into wax. Every funded trader earns that seal by proving discipline, and every payout we send keeps our side of it.</p>
            <p className="lead mt-4">We put forex, gold, indices and crypto on one MetaTrader 5 account because that is how modern traders actually trade, and we price in naira because our first community lives here.</p>
          </Reveal>
          <Reveal delay={0.15} className="mt-10 grid grid-cols-3 gap-4">
            <div><span className="num text-[30px] font-semibold">2026</span><div className="text-[13px] text-ink-4">Founded in Lagos</div></div>
            {[[24, 'Payout review', 'h'], [70, 'Instruments', '+']].map(([v, l, s]) => (
              <div key={l}><Counter value={v} suffix={s} className="text-[30px] font-semibold" /><div className="text-[13px] text-ink-4">{l}</div></div>
            ))}
          </Reveal>
        </div>
      </section>
      <section className="bg-mist/60 py-20 sm:py-24">
        <div className="wrap">
          <SectionHead center eyebrow="What we stand for" title="Four promises." />
          <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(([i, t, b]) => (
              <motion.div key={t} variants={item} className="card p-6">
                <BrandIcon name={i} />
                <h3 className="mt-5 text-[18px] font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{b}</p>
              </motion.div>
            ))}
          </Stagger>
        </div>
      </section>
      <CtaBand />
    </>
  )
}
