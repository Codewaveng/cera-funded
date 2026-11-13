import { useState } from 'react'
import { Search } from 'lucide-react'
import { PageHero } from '../components/ui'
import FaqList from '../components/FaqList'
import { Segmented } from '../components/PlanPicker'
import { Reveal } from '../components/motion'
import { CtaBand } from '../components/sections'
import { FAQ } from '../data/faq'

export default function Faq() {
  const [cat, setCat] = useState('General')
  const [q, setQ] = useState('')
  const items = q
    ? Object.values(FAQ).flat().filter(([a, b]) => (a + b).toLowerCase().includes(q.toLowerCase()))
    : FAQ[cat]
  return (
    <>
      <PageHero eyebrow="Help centre" title="Frequently asked questions.">
        <div className="relative w-full lg:w-[380px]">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search payouts, drawdown, KYC…" className="input h-12 pl-11" />
        </div>
      </PageHero>
      <section className="wrap max-w-4xl py-16 sm:py-20">
        {!q && <div className="overflow-x-auto pb-2"><Segmented id="faqcat" options={Object.keys(FAQ).map((k) => [k, k])} value={cat} onChange={setCat} /></div>}
        <Reveal key={cat + q} className="mt-8">
          {items.length ? <FaqList items={items} /> : <p className="py-16 text-center text-ink-3">No results for “{q}”. Try another word or contact support.</p>}
        </Reveal>
      </section>
      <CtaBand />
    </>
  )
}
