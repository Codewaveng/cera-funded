import { useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { RefreshCw, UserPlus, X, Image as ImageIcon } from 'lucide-react'
import PartnerCard from '../../components/PartnerCard'
import { DashTitle, Panel } from './DashLayout'
import { useAuth, useApi } from '../../lib/auth'
import { post, put, del } from '../../lib/api'
import { naira, fmtSize, SIZES } from '../../data/plans'

// Affiliate manager: add partner affiliates, give them rates and custom codes, track them, and ask for accounts
// (the admin approves those). Admins can open this page too.
const errText = (e) => (e?.details ? Object.values(e.details).flat()[0] : e?.message) || 'Something went wrong'
const dmy = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }) : '—')
const MODELS = [['instant', 'Instant'], ['one-step', '1 Step'], ['two-step', '2 Step']]
const PHASES = [['', 'Normal start'], ['phase1', 'Phase 1'], ['phase2', 'Phase 2'], ['funded', 'Funded']]
const Stat = ({ k, v }) => <div className="card p-4"><div className="text-[12.5px] text-ink-3">{k}</div><div className="num mt-1 text-[22px] font-black">{v}</div></div>
const Msg = ({ m }) => (m ? <div className={`rounded-lg px-3 py-2 text-[13px] ${m.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{m.t}</div> : null)

function AddAffiliate({ maxRate, onDone }) {
  const [f, setF] = useState({ email: '', rate: '10', codes: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { await post('/manager/affiliates', { email: f.email, rate: Number(f.rate), codes: f.codes }); setMsg({ ok: true, t: `${f.email} is now in your group.` }); setF({ email: '', rate: '10', codes: '' }); onDone() }
    catch (err) { setMsg({ ok: false, t: errText(err) }) } finally { setBusy(false) }
  }
  return (
    <Panel title="Add an affiliate">
      <form onSubmit={go} className="space-y-3">
        <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Their Cera account email" className="input" />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[12.5px] text-ink-3">Commission %<input type="number" min="0" max={maxRate} step="0.5" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} className="input mt-1" /></label>
          <label className="text-[12.5px] text-ink-3">Custom codes<input value={f.codes} onChange={(e) => setF({ ...f, codes: e.target.value })} placeholder="TUNDE, TUNDE-X" className="input mt-1" /></label>
        </div>
        <p className="text-[12px] text-ink-4">Up to {maxRate}%. Codes: 3 to 20 letters or numbers, comma separated. Their own code always works too.</p>
        <button disabled={busy} className="btn btn-md btn-primary w-full font-bold"><UserPlus size={16} />{busy ? 'Adding…' : 'Add to my group'}</button>
        <Msg m={msg} />
      </form>
    </Panel>
  )
}

function RequestAccount({ onDone }) {
  const [f, setF] = useState({ email: '', model: 'instant', size: SIZES[1], phase: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { await post('/manager/grants', { ...f, size: Number(f.size), phase: f.phase || undefined, note: f.note || undefined }); setMsg({ ok: true, t: 'Request sent. The admin approves it before the account is created.' }); setF({ ...f, email: '', note: '' }); onDone() }
    catch (err) { setMsg({ ok: false, t: errText(err) }) } finally { setBusy(false) }
  }
  return (
    <Panel title="Request an account">
      <form onSubmit={go} className="space-y-3">
        <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Trader or affiliate email" className="input" />
        <div className="grid grid-cols-3 gap-2">
          <select value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} className="input">{MODELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} className="input">{SIZES.map((s) => <option key={s} value={s}>{fmtSize(s)}</option>)}</select>
          <select value={f.phase} onChange={(e) => setF({ ...f, phase: e.target.value })} className="input">{PHASES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={500} placeholder="Reason (the admin sees this)" className="input" />
        <button disabled={busy} className="btn btn-md btn-dark w-full font-bold">{busy ? 'Sending…' : 'Send for approval'}</button>
        <Msg m={msg} />
      </form>
    </Panel>
  )
}

function Drawer({ row, maxRate, onClose, onSaved, onGraphic }) {
  const detail = useApi(row ? `/manager/affiliates/${row.id}` : null)
  const [rate, setRate] = useState(String(row.rate))
  const [codes, setCodes] = useState(row.codes.filter((c) => !c.main).map((c) => c.code).join(', '))
  const [msg, setMsg] = useState(null)
  const save = async () => { try { await put(`/manager/affiliates/${row.id}`, { rate: Number(rate), codes }); setMsg({ ok: true, t: 'Saved' }); onSaved() } catch (e) { setMsg({ ok: false, t: errText(e) }) } }
  const remove = async () => { if (!confirm(`Remove ${row.name} from your group? They go back to a basic affiliate.`)) return; try { await del(`/manager/affiliates/${row.id}`); onSaved(); onClose() } catch (e) { setMsg({ ok: false, t: errText(e) }) } }
  const st = detail.data?.stats
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between"><div><div className="text-[20px] font-black">{row.name}</div><div className="text-[13px] text-ink-4">{row.email}</div></div><button onClick={onClose} className="btn btn-sm btn-ghost" aria-label="Close"><X size={16} /></button></div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <label className="text-[12.5px] text-ink-3">Commission %<input type="number" min="0" max={maxRate} step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className="input mt-1" /></label>
          <label className="text-[12.5px] text-ink-3">Custom codes<input value={codes} onChange={(e) => setCodes(e.target.value)} className="input mt-1" /></label>
        </div>
        <div className="mt-3 flex gap-2"><button onClick={save} className="btn btn-md btn-primary font-bold">Save</button><button onClick={() => onGraphic(row)} className="btn btn-md btn-ghost"><ImageIcon size={15} />Announcement graphic</button><button onClick={remove} className="btn btn-md btn-ghost text-red-600">Remove from group</button></div>
        <div className="mt-3"><Msg m={msg} /></div>
        {!st ? <div className="mt-8 text-ink-4">Loading…</div> : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-2 text-center">
              {[['Clicks', st.clicks], ['Sign ups', st.signups], ['Buyers', st.buyers], ['Sales', naira(st.revenue)], ['Earned', naira(st.earned)], ['Unpaid', naira(st.available)]].map(([k, v]) => <div key={k} className="rounded-xl bg-mist p-3"><div className="text-[11.5px] text-ink-4">{k}</div><div className="num font-black">{v}</div></div>)}
            </div>
            <div className="mt-6 text-[12px] font-bold uppercase tracking-wider text-ink-4">Per code</div>
            {st.codes.map((c) => <div key={c.code} className="flex justify-between border-b border-line py-2 text-[13px]"><b>{c.code}</b><span className="num text-ink-3">{c.clicks} clicks · {c.signups} sign ups · {c.buyers} buyers · {c.conversion}% · {naira(c.revenue)}</span></div>)}
            <div className="mt-6 text-[12px] font-bold uppercase tracking-wider text-ink-4">Latest referrals</div>
            {(st.referrals || []).slice(0, 30).map((r, i) => <div key={i} className="flex justify-between border-b border-line py-2 text-[13px]"><span>{r.name} <span className="text-ink-4">{r.email} · {r.code}</span></span><span className="num">{r.orders} orders · {naira(r.revenue)}</span></div>)}
            {!st.referrals?.length && <div className="py-4 text-[13px] text-ink-4">No referrals yet.</div>}
          </>
        )}
      </div>
    </div>
  )
}

export default function Manager() {
  const { user } = useAuth()
  const o = useApi('/manager/overview')
  const [open, setOpen] = useState(null)
  const [card, setCard] = useState(null)
  const cardRef = useRef(null)
  const makeGraphic = (r) => { setOpen(null); setCard({ name: r.name, code: (r.codes.find((c) => !c.main) || r.codes[0])?.code || '', at: Date.now() }); setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }
  if (user && !['affiliate_manager', 'admin'].includes(user.role)) return <Navigate to="/dashboard" replace />
  const d = o.data
  const t = d?.totals
  return (
    <>
      <DashTitle title="Affiliate manager" sub="Your partner affiliates, their links and results. Account requests go to the admin for approval." action={<button onClick={o.reload} className="btn btn-sm btn-ghost"><RefreshCw size={14} />Refresh</button>} />
      {o.error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{o.error.message}</div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat k="Affiliates" v={t ? t.affiliates : '…'} /><Stat k="Link clicks" v={t ? t.clicks.toLocaleString() : '…'} /><Stat k="Sign ups" v={t ? t.signups.toLocaleString() : '…'} />
        <Stat k="Buyers" v={t ? t.buyers.toLocaleString() : '…'} /><Stat k="Sales" v={t ? naira(t.revenue) : '…'} /><Stat k="Commission" v={t ? naira(t.commission) : '…'} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Panel title="My affiliates" pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13.5px]">
                <thead><tr className="text-left text-[12px] text-ink-4">{['Affiliate', 'Rate', 'Codes', 'Clicks', 'Sign ups', 'Buyers', 'Sales', 'This month'].map((x) => <th key={x} className="px-4 py-3 font-medium">{x}</th>)}</tr></thead>
                <tbody>{(d?.rows || []).map((r) => (
                  <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer border-t border-line hover:bg-mist/60">
                    <td className="px-4 py-3"><div className="font-bold">{r.name}</div><div className="text-[12px] text-ink-4">{r.email}</div></td>
                    <td className="num px-4 py-3">{r.rate}%</td><td className="px-4 py-3 text-[12.5px]">{r.codes.map((c) => c.code).join(', ')}</td>
                    <td className="num px-4 py-3">{r.clicks}</td><td className="num px-4 py-3">{r.signups}</td><td className="num px-4 py-3">{r.buyers}</td><td className="num px-4 py-3">{naira(r.revenue)}</td><td className="num px-4 py-3 font-bold text-brand-600">{naira(r.thisMonth)}</td>
                  </tr>
                ))}</tbody>
              </table>
              {d && !d.rows.length && <div className="px-5 py-12 text-center text-[14px] text-ink-4">No affiliates yet. Add one with their Cera account email.</div>}
            </div>
          </Panel>
          <Panel title="My account requests" pad={false}>
            {(d?.grants || []).map((g) => (
              <div key={g._id} className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13.5px] first:border-0">
                <span><b>{g.user ? `${g.user.firstName} ${g.user.lastName}` : '—'}</b> <span className="text-ink-4">{g.user?.email}</span><br /><span className="text-ink-3">{g.model} · {fmtSize(g.size)}{g.phase ? ` · ${g.phase}` : ''} · {dmy(g.createdAt)}</span>{g.reason && <span className="block text-red-600">{g.reason}</span>}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${g.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : g.status === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>{g.status}</span>
              </div>
            ))}
            {d && !d.grants.length && <div className="px-5 py-8 text-center text-[13.5px] text-ink-4">No requests yet.</div>}
          </Panel>
        </div>
        <div className="space-y-6">
          <AddAffiliate maxRate={d?.maxRate || 20} onDone={o.reload} />
          <RequestAccount onDone={o.reload} />
        </div>
      </div>
      <div ref={cardRef} className="mt-6 scroll-mt-24">
        <Panel title="Partner announcement graphic"><PartnerCard affiliates={d?.rows || []} initial={card} /></Panel>
      </div>
      {open && <Drawer row={open} maxRate={d?.maxRate || 20} onClose={() => setOpen(null)} onSaved={o.reload} onGraphic={makeGraphic} />}
    </>
  )
}
