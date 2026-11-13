import { NavLink, Navigate, useParams } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { LEGAL, LEGAL_ORDER } from '../data/legal'
import { Reveal } from '../components/motion'

export default function Legal() {
  const { slug } = useParams()
  const doc = LEGAL[slug]
  if (!doc) return <Navigate to="/legal/terms" replace />
  return (
    <section className="wrap grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 pt-32 sm:pt-40 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-32 lg:self-start">
        <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-4">Legal centre</div>
        <nav className="-mx-4 mt-3 flex gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {LEGAL_ORDER.map((k) => (
            <NavLink key={k} to={`/legal/${k}`} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-[14px] transition ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-ink-3 hover:bg-mist hover:text-ink'}`}>
              {LEGAL[k].title}
            </NavLink>
          ))}
        </nav>
      </aside>
      <Reveal key={slug} as="article" className="min-w-0 max-w-3xl">
        <div className="flex items-center gap-2 text-[13px] text-ink-4"><FileText size={15} /> Last updated {doc.updated}</div>
        <h1 className="mt-3 text-[36px] font-semibold tracking-[-0.035em] sm:text-[44px]">{doc.title}</h1>
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-800">Draft for layout, to be reviewed by legal counsel before launch.</div>
        <div className="prose-legal mt-4">
          {doc.sections.map(([h, ps]) => (
            <div key={h}><h2>{h}</h2>{ps.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}</div>
          ))}
        </div>
      </Reveal>
    </section>
  )
}
