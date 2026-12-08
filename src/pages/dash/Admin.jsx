import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { Segmented } from '../../components/PlanPicker'
import { useAuth } from '../../lib/auth'
import { api, get, post, put } from '../../lib/api'
import { fmtSize, fmtMoney, SIZES } from '../../data/plans'
import PartnerCard from '../../components/PartnerCard'

// Admin console: business overview, Exness demo pool, trader accounts, payouts and KYC.
// Every call goes to /api/admin/*, which the server only answers for admin accounts.
const naira = (n) => fmtMoney(Math.round(Number(n) || 0))
const bankNo = (m) => m.accountNumber || (m.accountNumberLast4 ? `••••${m.accountNumberLast4}` : '')
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
const who = (u) => (u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email : '—')
const Pill = ({ tone = 'gray', children }) => {
  const c = { green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-800', red: 'bg-red-50 text-red-700', blue: 'bg-sky-50 text-sky-700', gray: 'bg-mist text-ink-3' }[tone]
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-bold ${c}`}>{children}</span>
}
const TONE = { open: 'amber', answered: 'green', active: 'green', funded: 'green', paid: 'green', approved: 'green', breached: 'red', rejected: 'red', closed: 'gray', review: 'amber', pending: 'amber', provisioning: 'amber', awaiting_link: 'amber', free: 'green', assigned: 'blue', used: 'gray', broken: 'red' }
const Stat = ({ k, v, sub }) => (
  <div className="card p-4"><div className="text-[12.5px] text-ink-3">{k}</div><div className="num mt-1 text-[24px] font-black tracking-tight">{v}</div>{sub && <div className="text-[12px] text-ink-4">{sub}</div>}</div>
)
const Table = ({ head, rows, empty }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-[13.5px]">
      <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-wider text-ink-4">{head.map((h) => <th key={h} className="px-3 py-2 font-bold">{h}</th>)}</tr></thead>
      <tbody>{rows.length ? rows : <tr><td colSpan={head.length} className="px-3 py-8 text-center text-ink-4">{empty}</td></tr>}</tbody>
    </table>
  </div>
)
const Row = ({ children }) => <tr className="border-b border-line/70 align-top last:border-0">{children}</tr>
const Td = ({ children, className = '' }) => <td className={`px-3 py-2.5 ${className}`}>{children}</td>

function useLoad(path, deps = []) {
  const [state, set] = useState({ data: null, err: '', loading: true })
  const load = () => { set((s) => ({ ...s, loading: true })); get(path).then((data) => set({ data, err: '', loading: false })).catch((e) => set({ data: null, err: e.message, loading: false })) }
  useEffect(load, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: load }
}

function Overview() {
  const o = useLoad('/admin/overview')
  const pool = useLoad('/admin/mt5/pool')
  const health = useLoad('/admin/mt5/health')
  const d = o.data
  const sizes = Object.values(pool.data?.sizes || {})
  const free = sizes.reduce((s, x) => s + x.free, 0)
  const bridgeOk = health.data && (health.data.ok || health.data.terminal)
  return (
    <div className="space-y-6">
      {o.err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{o.err}</div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat k="Traders" v={d ? d.users : '…'} />
        <Stat k="Active challenges" v={d ? d.active : '…'} sub={d ? `${d.funded} funded` : ''} />
        <Stat k="Breached" v={d ? d.breached : '…'} />
        <Stat k="Withdrawals to review" v={d ? d.payoutsInReview : '…'} sub={d ? `${d.affiliateWithdrawals} are commission` : ''} />
        <Stat k="Support waiting" v={d ? d.ticketsOpen : '…'} />
        <Stat k="Account requests" v={d ? d.grantsPending : '…'} sub="from affiliate managers" />
        <Stat k="Revenue (paid orders)" v={d ? naira(d.revenue) : '…'} sub="free launch orders count as ₦0" />
        <Stat k="Free Exness demos" v={pool.data ? free : '…'} sub={pool.data ? `${pool.data.waiting.length} buyers waiting` : ''} />
        <Stat k="MT5 sync" v={health.data ? (bridgeOk ? 'Online' : health.data.provider === 'mock' ? 'Off here' : 'Offline') : health.err ? 'Offline' : '…'} sub={health.data?.provider === 'mock' ? 'runs on the Windows PC worker' : health.data?.account ? `on ${health.data.account.login}` : ''} />
        <Stat k="USD rate" v={pool.data ? `₦${pool.data.usdNgn}` : '…'} sub="for demo balances" />
      </div>
      <PoolSizes pool={pool} />
    </div>
  )
}

function PoolSizes({ pool }) {
  const rate = pool.data?.usdNgn || 1550
  const rows = Object.values(pool.data?.sizes || {}).map((s) => (
    <Row key={`${s.currency}${s.balanceUsd}`}><Td className="font-bold">{fmtSize(s.sizeNgn || Math.round(s.balanceUsd * rate))}</Td><Td className="num">{s.currency === 'NGN' ? naira(s.balanceUsd) : `$${s.balanceUsd}`}</Td><Td><Pill tone={s.free ? 'green' : 'red'}>{s.free} free</Pill></Td><Td>{s.assigned}</Td><Td>{s.used}</Td><Td>{s.broken}</Td></Row>
  ))
  return (
    <Panel title="Exness demo pool" pad={false} action={<button onClick={pool.reload} className="btn btn-sm btn-ghost"><RefreshCw size={14} />Refresh</button>}>
      <Table head={['Challenge', 'Demo balance', 'Available', 'In use', 'Used up', 'Retired']} rows={rows} empty="No demos in the pool yet. Add them in Admin > MT5 pool." />
      {!!pool.data?.waiting.length && <div className="border-t border-line px-5 py-3 text-[13px] text-amber-800">Waiting for a demo: {pool.data.waiting.map((w) => `${w.code} (${fmtSize(w.size)}, needs $${w.needsUsd})`).join(', ')}</div>}
    </Panel>
  )
}

function Pool() {
  const pool = useLoad('/admin/mt5/pool')
  const [msg, setMsg] = useState('')
  const act = async (id, action) => {
    if (action === 'retire' && !confirm('Retire this demo? It will not be handed out again.')) return
    try { await post(`/admin/mt5/slots/${id}/${action}`); setMsg(action === 'recycle' ? 'Demo put back in the pool' : 'Demo retired'); pool.reload() } catch (e) { setMsg(e.message) }
  }
  const rows = (pool.data?.slots || []).map((s) => (
    <Row key={s._id}><Td className="num font-bold">{s.login}</Td><Td>{s.server}</Td><Td className="num">{s.currency === 'NGN' ? naira(s.balanceUsd) : `$${s.balanceUsd}`}</Td><Td><Pill tone={TONE[s.status]}>{s.status}</Pill></Td><Td className="text-ink-3">{when(s.assignedAt)}</Td>
      <Td>{s.status === 'used' && <button onClick={() => act(s._id, 'recycle')} className="btn btn-sm btn-ghost">Reuse</button>}{['free', 'used'].includes(s.status) && <button onClick={() => act(s._id, 'retire')} className="btn btn-sm btn-ghost text-red-600">Retire</button>}</Td></Row>
  ))
  return (
    <div className="space-y-6">
      <AddDemos onDone={pool.reload} />
      <PoolSizes pool={pool} />
      {msg && <div className="rounded-lg bg-mist px-3 py-2 text-[13px]">{msg}</div>}
      <Panel title="Every demo" pad={false}><Table head={['Login', 'Server', 'Balance', 'Status', 'Assigned', '']} rows={rows} empty="No demos yet." /></Panel>
      <p className="text-[12.5px] text-ink-4">Before reusing a demo, reset its balance in your Exness Personal Area so the next trader starts clean.</p>
    </div>
  )
}

function Accounts() {
  const [status, setStatus] = useState('')
  const a = useLoad(`/admin/accounts${status ? `?status=${status}` : ''}`, [status])
  const replaceDemo = async (code) => {
    if (!window.confirm(`Retire ${code}'s current demo and give it the next free demo of the same size? Use this when the trader can't log in.`)) return
    try { const r = await post(`/admin/accounts/${code}/replace-demo`); window.alert(r.account?.mt5?.login ? `${code} now has demo ${r.account.mt5.login}. The trader gets the new login by email.` : `${code} is waiting for a free demo of this size. Add one in MT5 pool.`) } catch (e) { window.alert(e.message) }
    a.reload()
  }
  const rows = (a.data?.accounts || []).map((x) => (
    <Row key={x._id}><Td className="font-bold">{x.code}</Td><Td>{who(x.user)}<div className="text-[12px] text-ink-4">{x.user?.email}</div></Td><Td>{x.market} · {x.model}</Td><Td className="num">{fmtSize(x.size)}</Td>
      <Td className="num">{naira(x.equity)}<div className={`text-[12px] ${x.equity >= x.size ? 'text-emerald-600' : 'text-red-600'}`}>{((x.equity / x.size - 1) * 100).toFixed(2)}%</div></Td>
      <Td><Pill tone={TONE[x.status]}>{x.status}</Pill><div className="mt-1 text-[12px] text-ink-4">{x.phase}</div></Td><Td className="text-[12.5px]">{x.mt5?.login ? `${x.mt5.login}` : '—'}{x.mt5?.lastError && <div className="text-red-600">{x.mt5.lastError}</div>}{x.mt5?.lastError && x.status === 'active' && <button onClick={() => replaceDemo(x.code)} className="btn btn-sm btn-ghost mt-1">Give a new demo</button>}</Td></Row>
  ))
  return (
    <Panel title="Trader accounts" pad={false} action={<select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="">All</option><option value="active">Active</option><option value="provisioning">Provisioning</option><option value="awaiting_link">Waiting for demo</option><option value="breached">Breached</option><option value="closed">Closed</option></select>}>
      <Table head={['Code', 'Trader', 'Plan', 'Size', 'Equity', 'Status', 'MT5']} rows={rows} empty={a.loading ? 'Loading…' : 'No accounts.'} />
    </Panel>
  )
}

function Payouts() {
  const [status, setStatus] = useState('review')
  const [kind, setKind] = useState('')
  const p = useLoad(`/admin/payouts?status=${status}${kind ? `&kind=${kind}` : ''}`, [status, kind])
  const act = async (ref, action) => {
    const note = action === 'reject' ? prompt('Reason shown to the trader:', 'Please contact support.') : action === 'paid' ? prompt('Transfer reference (optional):', '') : undefined
    if (note === null) return
    try { await post(`/admin/payouts/${ref}/${action}`, { note }); p.reload() } catch (e) { alert(e.message) }
  }
  const rows = (p.data?.payouts || []).map((x) => (
    <Row key={x._id}><Td className="font-bold">{x.reference}</Td><Td>{who(x.user)}<div className="text-[12px] text-ink-4">{x.user?.email}</div></Td><Td>{x.kind === 'affiliate' ? <Pill tone="blue">commission</Pill> : <>{x.account?.code}<div className="text-[12px] text-ink-4">{x.account && fmtSize(x.account.size)}</div></>}</Td>
      <Td className="num font-bold">{naira(x.amount)}<div className="text-[12px] font-normal text-ink-4">gross {naira(x.gross)}</div></Td>
      <Td className="text-[12.5px]">{x.method?.type === 'bank' ? <>{x.method.bankName}<br /><span className="num font-bold">{bankNo(x.method)}</span><br />{x.method.accountName}</> : <>USDT<br />{x.method?.address}</>}</Td>
      <Td><Pill tone={TONE[x.status]}>{x.status}</Pill><div className="mt-1 text-[12px] text-ink-4">{when(x.createdAt)}</div></Td>
      <Td className="space-y-1">{x.status === 'review' && <button onClick={() => act(x.reference, 'approve')} className="btn btn-sm btn-primary w-full">Approve</button>}{x.status === 'approved' && <button onClick={() => act(x.reference, 'paid')} className="btn btn-sm btn-primary w-full">Mark paid</button>}{['review', 'approved'].includes(x.status) && <button onClick={() => act(x.reference, 'reject')} className="btn btn-sm btn-ghost w-full text-red-600">Reject</button>}</Td></Row>
  ))
  return (
    <Panel title="Withdrawals" pad={false} action={<div className="flex gap-2"><select value={kind} onChange={(e) => setKind(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="">Profit and commission</option><option value="trading">Trading profit</option><option value="affiliate">Affiliate commission</option></select><select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="review">To review</option><option value="approved">Approved, not paid</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="">All</option></select></div>}>
      <Table head={['Reference', 'Trader', 'Account', 'Amount', 'Pay to', 'Status', '']} rows={rows} empty={p.loading ? 'Loading…' : 'Nothing here.'} />
    </Panel>
  )
}

function Users() {
  const u = useLoad('/admin/users')
  const [q, setQ] = useState('')
  const list = (u.data?.users || []).filter((x) => !q || `${x.firstName} ${x.lastName} ${x.email}`.toLowerCase().includes(q.toLowerCase()))
  const rows = list.map((x) => (
    <Row key={x._id}><Td className="font-bold">{who(x)}<div className="text-[12px] font-normal text-ink-4">{x.email}</div></Td><Td>{x.role === 'admin' ? <Pill tone="blue">admin</Pill> : x.role === 'affiliate_manager' ? <Pill tone="blue">aff. manager</Pill> : x.affiliate?.pro ? <Pill tone="green">partner</Pill> : 'trader'}</Td><Td className="text-ink-3">{when(x.createdAt)}</Td>
      <Td><Pill tone={TONE[x.kyc?.status] || 'gray'}>{x.kyc?.status || 'none'}</Pill>{x.kyc?.legalName && <div className="mt-1 text-[12px] text-ink-4">{x.kyc.legalName} · {x.kyc.docType}</div>}</Td>
      <Td className="num text-ink-3">{x.phone || '—'}</Td></Row>
  ))
  return <Panel title={`Users (${list.length})`} pad={false} action={<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className="input h-8 w-56 text-[13px]" />}><Table head={['Name', 'Role', 'Joined', 'KYC', 'Phone']} rows={rows} empty={u.loading ? 'Loading…' : 'No users.'} /><div className="border-t border-line px-5 py-2.5 text-[12.5px] text-ink-4">Review and approve identity documents in the KYC tab.</div></Panel>
}

// The IP address PayKassa sees when this server calls it, for PayKassa's "List of allowed IP addresses".
function OutboundIp({ onCopy }) {
  const o = useLoad('/admin/settings/outbound-ip')
  const ips = o.data?.ips || []
  const line = ips.join(';')
  return (
    <Panel title="Server IP for PayKassa's allowed-IP list" action={<button onClick={o.reload} className="btn btn-sm btn-ghost"><RefreshCw size={14} />Check again</button>}>
      {o.loading ? 'Checking…' : !ips.length ? <span className="text-red-700">Could not detect the server's IP right now. Try again in a minute.</span> : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2">
            <div className="min-w-0 flex-1"><div className="text-[11.5px] text-ink-4">Paste into "List of allowed IP addresses"</div><div className="truncate font-mono text-[14px] font-bold">{line}</div></div>
            <button onClick={() => navigator.clipboard?.writeText(line).then(() => onCopy('IP copied'))} className="btn btn-sm btn-ghost">Copy</button>
          </div>
          <p className="text-[12.5px] leading-relaxed text-ink-4">
            {o.data?.onRender ? 'Render can send traffic from a few addresses in its region, and they can change. If a buyer ever sees "Could not start the crypto payment", press Check again: a new IP here means it must be added to PayKassa too (separate them with ;). Leaving PayKassa\'s list empty avoids this entirely.' : 'This is the IP of the computer running this server right now, not the live Render server. Open this page on the live site to get the right IP.'}
          </p>
        </div>
      )}
    </Panel>
  )
}

function Payments() {
  const s = useLoad('/admin/settings/payments')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (s.data && !form) setForm({ sciId: s.data.paykassa.sciId, sciKey: '', test: s.data.paykassa.test }) }, [s.data]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (body, ok) => {
    setBusy(true); setMsg(null)
    try { const v = await put('/admin/settings/payments', body); s.reload(); setForm({ sciId: v.paykassa.sciId, sciKey: '', test: v.paykassa.test }); setMsg({ ok: true, t: ok }) }
    catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) }
  }
  const d = s.data
  if (!d || !form) return <Panel>{s.err ? <span className="text-red-700">{s.err}</span> : 'Loading…'}</Panel>
  const live = d.paykassa.sciId && d.paykassa.hasKey
  const Copy = ({ label, value }) => (
    <div className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2"><div className="min-w-0 flex-1"><div className="text-[11.5px] text-ink-4">{label}</div><div className="truncate font-mono text-[12.5px]">{value}</div></div>
      <button type="button" onClick={() => navigator.clipboard?.writeText(value).then(() => setMsg({ ok: true, t: `${label} copied` }))} className="btn btn-sm btn-ghost">Copy</button></div>
  )
  return (
    <div className="space-y-6">
      {msg && <div className={`rounded-lg px-3 py-2 text-[13.5px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
      <Panel title="Free checkout">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[17px] font-bold">{d.freeCheckout ? 'ON: every challenge is free' : 'OFF: buyers pay'}</div>
            <p className="mt-1 text-[13.5px] text-ink-3">{d.freeCheckout ? 'Nobody is charged; challenges are created straight away.' : d.alatpay.live || live ? `Buyers pay ${[d.alatpay.live && 'in naira through ALATPay', live && 'in USDT through PayKassa'].filter(Boolean).join(' or ')}.` : 'No payment method is set up yet, so nobody can buy. Add ALATPay or PayKassa below, or switch free checkout on.'}</p>
          </div>
          <button disabled={busy} onClick={() => { if (d.freeCheckout || confirm('Switch free checkout ON? Everyone gets challenges without paying until you switch it off.')) save({ freeCheckout: !d.freeCheckout }, `Free checkout switched ${d.freeCheckout ? 'off' : 'on'}`) }}
            className={`relative h-9 w-16 shrink-0 rounded-full transition ${d.freeCheckout ? 'bg-brand-500' : 'bg-line'}`} aria-label="Toggle free checkout" role="switch" aria-checked={d.freeCheckout}>
            <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${d.freeCheckout ? 'left-8' : 'left-1'}`} />
          </button>
        </div>
      </Panel>
      <AlatPay d={d} onSaved={s.reload} setMsg={setMsg} />
      <Panel title="PayKassa (crypto payments)" action={<Pill tone={live ? (d.paykassa.test ? 'amber' : 'green') : 'gray'}>{live ? (d.paykassa.test ? 'Test mode' : 'Connected') : 'Not set up'}</Pill>}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save({ sciId: form.sciId, sciKey: form.sciKey || undefined, test: form.test }, 'PayKassa settings saved') }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">Merchant ID<input className="input mt-1" value={form.sciId} onChange={(e) => setForm({ ...form, sciId: e.target.value })} placeholder="e.g. 12345" autoComplete="off" /></label>
            <label className="block text-[13px] font-medium">Merchant password<input className="input mt-1" type="password" value={form.sciKey} onChange={(e) => setForm({ ...form, sciKey: e.target.value })} placeholder={d.paykassa.hasKey ? 'Saved. Leave blank to keep it' : 'From PayKassa > Merchants'} autoComplete="new-password" /></label>
          </div>
          {d.paykassa.keyUnreadable && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">The saved password can't be read on this server (different SECRETS_KEY). Enter it again.</div>}
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={form.test} onChange={(e) => setForm({ ...form, test: e.target.checked })} className="accent-brand-500" />Test mode (PayKassa test payments, no real money)</label>
          {d.lastPaykassa?.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">Last PayKassa error ({when(d.lastPaykassa.at)}): {d.lastPaykassa.error}</div>}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn btn-md btn-primary">{busy ? 'Saving…' : 'Save'}</button>
            {live && <button type="button" disabled={busy} onClick={async () => { setBusy(true); setMsg(null); try { const t = await post('/admin/settings/payments/test'); setMsg({ ok: t.ok, t: t.message }); s.reload() } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) } }} className="btn btn-md btn-ghost">Test connection</button>}
            {d.paykassa.hasKey && <button type="button" disabled={busy} onClick={() => confirm('Remove the saved PayKassa password? Crypto payments stop until you add it again.') && save({ clearKey: true, sciId: '' }, 'PayKassa disconnected')} className="btn btn-md btn-ghost text-red-600">Disconnect</button>}
          </div>
          <p className="text-[12.5px] text-ink-4">The password is stored encrypted and is never shown again. {d.paykassa.source === 'environment' && 'Currently using the PAYKASSA_* values from Render; saving here overrides them.'}{d.updatedBy && ` Last changed by ${d.updatedBy}, ${when(d.updatedAt)}.`}</p>
        </form>
      </Panel>
      <Panel title="Paste these into PayKassa merchant settings">
        <div className="space-y-2">
          <Copy label="Invoice Payment Notification URL (sci_confirm_order)" value={d.urls.process} />
          <Copy label="Success URL" value={d.urls.success} />
          <Copy label="Fail URL" value={d.urls.fail} />
        </div>
        <p className="mt-3 text-[12.5px] text-ink-4">Leave PayKassa's "Transaction Notification URL" empty.</p>
      </Panel>
      <OutboundIp onCopy={(t) => setMsg({ ok: true, t })} />
    </div>
  )
}

/* ---------- Add accounts (no payment), and managers' requests ---------- */
const MODELS = [['two-step', '2 Step'], ['one-step', '1 Step']]
const PHASES = [['', 'Normal start (phase 1)'], ['phase1', 'Phase 1'], ['phase2', 'Phase 2'], ['funded', 'Funded']]
function Grants() {
  const [f, setF] = useState({ email: '', model: 'two-step', size: String(SIZES[1]), phase: 'funded', note: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [status, setStatus] = useState('pending')
  const g = useLoad(`/admin/grants${status ? `?status=${status}` : ''}`, [status])
  const add = async (e) => {
    e.preventDefault()
    if (!confirm(`Create a ${f.model} ${fmtSize(Number(f.size))} account${f.phase ? ` (${f.phase})` : ''} for ${f.email}? No payment is taken.`)) return
    setBusy(true); setMsg(null)
    try { const r = await post('/admin/accounts/grant', { ...f, size: Number(f.size), phase: f.phase || undefined, note: f.note || undefined }); setMsg({ ok: true, t: `Created ${r.account.code} for ${f.email}.${r.account.market === 'forex' ? ' The MT5 login is handed out from the demo pool.' : ''}` }); setF({ ...f, email: '', note: '' }) }
    catch (err) { setMsg({ ok: false, t: err.message }) } finally { setBusy(false) }
  }
  const decide = async (id, action) => {
    const reason = action === 'reject' ? prompt('Reason (the manager sees it):', '') : ''
    if (reason === null) return
    try { await post(`/admin/grants/${id}/${action}`, { reason }); g.reload() } catch (e) { alert(e.message) }
  }
  const rows = (g.data?.grants || []).map((x) => (
    <Row key={x._id}><Td className="font-bold">{who(x.user)}<div className="text-[12px] font-normal text-ink-4">{x.user?.email}</div></Td><Td>{x.model} · {fmtSize(x.size)}{x.phase ? ` · ${x.phase}` : ''}</Td><Td>{who(x.requestedBy)}<div className="text-[12px] text-ink-4">{x.note}</div></Td><Td className="text-ink-3">{when(x.createdAt)}</Td>
      <Td><Pill tone={TONE[x.status] || 'gray'}>{x.status}</Pill>{x.account?.code && <div className="mt-1 text-[12px]">{x.account.code}</div>}{x.reason && <div className="mt-1 text-[12px] text-red-600">{x.reason}</div>}</Td>
      <Td>{x.status === 'pending' && <div className="flex gap-1"><button onClick={() => decide(x._id, 'approve')} className="btn btn-sm btn-primary">Approve</button><button onClick={() => decide(x._id, 'reject')} className="btn btn-sm btn-ghost text-red-600">Reject</button></div>}</Td></Row>
  ))
  return (
    <div className="space-y-6">
      <Panel title="Add an account for a trader">
        <form onSubmit={add} className="grid gap-3 md:grid-cols-2">
          <label className="text-[13px] font-medium">Trader email<input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="input mt-1" placeholder="They must have a Cera account" /></label>
          <label className="text-[13px] font-medium">Note (in the account history)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={500} className="input mt-1" placeholder="e.g. giveaway winner, partner deal" /></label>
          <label className="text-[13px] font-medium">Challenge<select value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} className="input mt-1">{MODELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="text-[13px] font-medium">Size<select value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} className="input mt-1">{SIZES.map((s) => <option key={s} value={s}>{fmtSize(s)}</option>)}</select></label>
          <label className="text-[13px] font-medium md:col-span-2">Start in<select value={f.phase} onChange={(e) => setF({ ...f, phase: e.target.value })} className="input mt-1">{PHASES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="md:col-span-2"><button disabled={busy} className="btn btn-md btn-primary font-bold">{busy ? 'Creating…' : 'Create account'}</button></div>
        </form>
        {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
        <p className="mt-3 text-[12.5px] text-ink-4">Added accounts cost nothing, are not counted as revenue, and pay no affiliate commission. A funded account follows the normal payout rules.</p>
      </Panel>
      <Panel title="Account requests from affiliate managers" pad={false} action={<select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="pending">Waiting</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select>}>
        <Table head={['For', 'Account', 'Asked by', 'When', 'Status', '']} rows={rows} empty={g.loading ? 'Loading…' : 'No requests.'} />
      </Panel>
    </div>
  )
}

/* ---------- Support inbox ---------- */
function Support() {
  const [status, setStatus] = useState('open')
  const t = useLoad(`/admin/tickets${status ? `?status=${status}` : ''}`, [status])
  const [open, setOpen] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const list = t.data?.tickets || []
  const cur = list.find((x) => x._id === open)
  const send = async (close) => {
    setBusy(true)
    try { const r = await post(`/admin/tickets/${cur._id}/reply`, { message: reply, close }); setReply(''); t.reload(); if (!r.delivered) alert(`This person was not signed in when they wrote, so the reply is saved here only. Email them at ${cur.email}.`) }
    catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  const setSt = async (s) => { try { await post(`/admin/tickets/${cur._id}/status`, { status: s }); t.reload() } catch (e) { alert(e.message) } }
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
      <Panel title="Support messages" pad={false} action={<select value={status} onChange={(e) => { setStatus(e.target.value); setOpen(null) }} className="input h-9 w-auto text-[13px]"><option value="open">Waiting for reply</option><option value="answered">Answered</option><option value="closed">Closed</option><option value="">All</option></select>}>
        {list.map((x) => (
          <button key={x._id} onClick={() => setOpen(x._id)} className={`block w-full border-t border-line px-5 py-3 text-left first:border-0 hover:bg-mist/60 ${open === x._id ? 'bg-mist' : ''}`}>
            <div className="flex justify-between gap-2 text-[13.5px]"><b className="truncate">{x.user ? who(x.user) : x.name}</b><span className="shrink-0 text-[12px] text-ink-4">{when(x.updatedAt)}</span></div>
            <div className="text-[12.5px] text-ink-3">{x.code} · {x.topic}{x.accountCode ? ` · ${x.accountCode}` : ''}</div>
            <div className="truncate text-[12.5px] text-ink-4">{(x.replies?.length ? x.replies[x.replies.length - 1].body : x.message)}</div>
          </button>
        ))}
        {!list.length && <div className="px-5 py-10 text-center text-[13.5px] text-ink-4">{t.loading ? 'Loading…' : 'No messages here.'}</div>}
      </Panel>
      {cur ? (
        <Panel title={`${cur.code} · ${cur.topic}`} action={<Pill tone={cur.status === 'open' ? 'amber' : cur.status === 'answered' ? 'green' : 'gray'}>{cur.status}</Pill>}>
          <div className="mb-3 text-[13px] text-ink-3">{cur.user ? who(cur.user) : cur.name} · <a href={`mailto:${cur.email}?subject=${encodeURIComponent(`Cera support ${cur.code}`)}`} className="text-brand-600 underline">{cur.email}</a>{cur.user ? ' · signed in (replies reach their dashboard)' : ' · not signed in (reply by email too)'}</div>
          <div className="space-y-3">
            <div className="rounded-xl bg-mist p-3 text-[14px]"><div className="mb-1 text-[11.5px] text-ink-4">{when(cur.createdAt)}</div><div className="whitespace-pre-wrap">{cur.message}</div></div>
            {(cur.replies || []).map((r, i) => <div key={i} className={`rounded-xl p-3 text-[14px] ${r.from === 'admin' ? 'ml-6 bg-brand-50' : 'bg-mist'}`}><div className="mb-1 text-[11.5px] text-ink-4">{r.from === 'admin' ? `Support (${r.by})` : 'Trader'} · {when(r.at)}</div><div className="whitespace-pre-wrap">{r.body}</div></div>)}
          </div>
          <textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" className="input mt-4 h-auto py-3" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button disabled={busy || !reply.trim()} onClick={() => send(false)} className="btn btn-md btn-primary font-bold">Send reply</button>
            <button disabled={busy || !reply.trim()} onClick={() => send(true)} className="btn btn-md btn-ghost">Send and close</button>
            {cur.status !== 'closed' ? <button onClick={() => setSt('closed')} className="btn btn-md btn-ghost">Close</button> : <button onClick={() => setSt('open')} className="btn btn-md btn-ghost">Reopen</button>}
          </div>
        </Panel>
      ) : <div className="card grid place-items-center p-10 text-[14px] text-ink-4">Pick a message to read and reply.</div>}
    </div>
  )
}

/* ---------- Affiliates and affiliate managers ---------- */
function Affiliates() {
  const a = useLoad('/admin/affiliates')
  const u = useLoad('/admin/users')
  const [edit, setEdit] = useState(null)
  const [msg, setMsg] = useState(null)
  const d = a.data
  const managers = d?.managers || []
  const setRole = async (id, role) => { try { await put(`/admin/users/${id}/role`, { role }); setMsg({ ok: true, t: role === 'affiliate_manager' ? 'Now an affiliate manager' : 'Back to trader' }); a.reload(); u.reload() } catch (e) { setMsg({ ok: false, t: e.message }) } }
  const saveAff = async () => {
    try { await put(`/admin/affiliates/${edit.id}`, { pro: true, rate: Number(edit.rate), codes: edit.codes, manager: edit.manager || null }); setMsg({ ok: true, t: `Saved ${edit.name}` }); setEdit(null); a.reload() } catch (e) { setMsg({ ok: false, t: e.message }) }
  }
  const removeAff = async (r) => { if (!confirm(`Make ${r.name} a basic affiliate again?`)) return; try { await put(`/admin/affiliates/${r.id}`, { pro: false }); a.reload() } catch (e) { setMsg({ ok: false, t: e.message }) } }
  const [mgrEmail, setMgrEmail] = useState('')
  const addManager = () => { const x = (u.data?.users || []).find((y) => y.email === mgrEmail.trim().toLowerCase()); if (!x) return setMsg({ ok: false, t: 'No user with that email' }); setRole(x._id, 'affiliate_manager'); setMgrEmail('') }
  return (
    <div className="space-y-6">
      {msg && <div className={`rounded-lg px-3 py-2 text-[13.5px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat k="Managers" v={d ? managers.length : '…'} /><Stat k="Partner affiliates" v={d ? d.totals.affiliates : '…'} /><Stat k="Link clicks" v={d ? d.totals.clicks : '…'} />
        <Stat k="Sign ups" v={d ? d.totals.signups : '…'} /><Stat k="Partner sales" v={d ? naira(d.totals.revenue) : '…'} /><Stat k="Partner commission" v={d ? naira(d.totals.commission) : '…'} />
      </div>
      <Panel title="Affiliate managers" pad={false} action={<div className="flex gap-2"><input value={mgrEmail} onChange={(e) => setMgrEmail(e.target.value)} placeholder="User email" className="input h-9 w-56 text-[13px]" /><button onClick={addManager} className="btn btn-sm btn-primary">Make manager</button></div>}>
        <Table head={['Manager', 'Affiliates', 'Sign ups', 'Buyers', 'Sales', 'Commission', '']} empty={a.loading ? 'Loading…' : 'No managers yet. Make one with their email.'} rows={managers.map((m) => (
          <Row key={m.id}><Td className="font-bold">{m.name}<div className="text-[12px] font-normal text-ink-4">{m.email}</div></Td><Td className="num">{m.affiliates}</Td><Td className="num">{m.signups}</Td><Td className="num">{m.buyers}</Td><Td className="num">{naira(m.revenue)}</Td><Td className="num">{naira(m.commission)}</Td>
            <Td><button onClick={() => confirm(`Remove ${m.name} as a manager? Their affiliates stay partners, managed by you.`) && setRole(m.id, 'trader')} className="btn btn-sm btn-ghost text-red-600">Remove</button></Td></Row>
        ))} />
      </Panel>
      <Panel title="Partner affiliates" pad={false}>
        <Table head={['Affiliate', 'Manager', 'Rate', 'Codes', 'Clicks', 'Sign ups', 'Buyers', 'Sales', 'Unpaid', '']} empty={a.loading ? 'Loading…' : 'No partner affiliates yet.'} rows={(d?.affiliates || []).map((r) => (
          <Row key={r.id}><Td className="font-bold">{r.name}<div className="text-[12px] font-normal text-ink-4">{r.email}</div></Td><Td>{r.managerName}</Td><Td className="num">{r.rate}%</Td><Td className="text-[12.5px]">{r.codes.map((c) => c.code).join(', ')}</Td>
            <Td className="num">{r.clicks}</Td><Td className="num">{r.signups}</Td><Td className="num">{r.buyers}</Td><Td className="num">{naira(r.revenue)}</Td><Td className="num">{naira(r.available)}</Td>
            <Td><div className="flex gap-1"><button onClick={() => setEdit({ id: r.id, name: r.name, rate: String(r.rate), codes: r.codes.filter((c) => !c.main).map((c) => c.code).join(', '), manager: r.manager ? String(r.manager) : '' })} className="btn btn-sm btn-ghost">Edit</button><button onClick={() => removeAff(r)} className="btn btn-sm btn-ghost text-red-600">Remove</button></div></Td></Row>
        ))} />
      </Panel>
      <Panel title="Top affiliates by sales (all)" pad={false}>
        <Table head={['Affiliate', 'Sales', 'Revenue', 'Commission', '']} empty={a.loading ? 'Loading…' : 'No referral sales yet.'} rows={(d?.top || []).map((r) => (
          <Row key={r.id}><Td className="font-bold">{r.name}<div className="text-[12px] font-normal text-ink-4">{r.email}</div></Td><Td className="num">{r.sales}</Td><Td className="num">{naira(r.revenue)}</Td><Td className="num">{naira(r.commission)}</Td>
            <Td>{r.pro ? <Pill tone="green">partner</Pill> : <button onClick={() => setEdit({ id: r.id, name: r.name, rate: '10', codes: '', manager: '' })} className="btn btn-sm btn-ghost">Make partner</button>}</Td></Row>
        ))} />
      </Panel>
      {edit && (
        <Panel title={`Partner deal: ${edit.name}`}>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-[13px] font-medium">Commission % (0–50)<input type="number" min="0" max="50" step="0.5" value={edit.rate} onChange={(e) => setEdit({ ...edit, rate: e.target.value })} className="input mt-1" /></label>
            <label className="text-[13px] font-medium">Custom codes<input value={edit.codes} onChange={(e) => setEdit({ ...edit, codes: e.target.value })} placeholder="CODE1, CODE2" className="input mt-1" /></label>
            <label className="text-[13px] font-medium">Manager<select value={edit.manager} onChange={(e) => setEdit({ ...edit, manager: e.target.value })} className="input mt-1"><option value="">None (you)</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          </div>
          <div className="mt-3 flex gap-2"><button onClick={saveAff} className="btn btn-md btn-primary font-bold">Save</button><button onClick={() => setEdit(null)} className="btn btn-md btn-ghost">Cancel</button></div>
        </Panel>
      )}
    </div>
  )
}

function AlatPay({ d, onSaved, setMsg }) {
  const a = d.alatpay
  const [f, setF] = useState({ businessId: a.businessId, publicKey: a.publicKey, secretKey: '', webhookSecret: '' })
  const [busy, setBusy] = useState(false)
  const save = async (body, ok) => { setBusy(true); try { await put('/admin/settings/payments', { alatpay: body }); setF((x) => ({ ...x, secretKey: '', webhookSecret: '' })); onSaved(); setMsg({ ok: true, t: ok }) } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) } }
  return (
    <Panel title="ALATPay (naira payments)" action={<Pill tone={a.live ? (a.hasWebhookSecret ? 'green' : 'amber') : 'gray'}>{a.live ? (a.hasWebhookSecret ? 'Connected' : 'Add webhook secret') : 'Not set up'}</Pill>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save({ businessId: f.businessId, publicKey: f.publicKey, secretKey: f.secretKey || undefined, webhookSecret: f.webhookSecret || undefined }, 'ALATPay settings saved') }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-[13px] font-medium">Business ID<input className="input mt-1" value={f.businessId} onChange={(e) => setF({ ...f, businessId: e.target.value })} autoComplete="off" placeholder="From ALATPay > Business" /></label>
          <label className="block text-[13px] font-medium">Public key<input className="input mt-1" value={f.publicKey} onChange={(e) => setF({ ...f, publicKey: e.target.value })} autoComplete="off" placeholder="Used by the payment popup" /></label>
          <label className="block text-[13px] font-medium">Secret key<input className="input mt-1" type="password" value={f.secretKey} onChange={(e) => setF({ ...f, secretKey: e.target.value })} autoComplete="new-password" placeholder={a.hasSecret ? 'Saved. Leave blank to keep it' : 'Checks every payment with ALATPay'} /></label>
          <label className="block text-[13px] font-medium">Webhook secret key<input className="input mt-1" type="password" value={f.webhookSecret} onChange={(e) => setF({ ...f, webhookSecret: e.target.value })} autoComplete="new-password" placeholder={a.hasWebhookSecret ? 'Saved. Leave blank to keep it' : 'Verifies ALATPay notifications'} /></label>
        </div>
        {a.unreadable && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">A saved key can't be read on this server (SECRETS_KEY changed). Enter it again.</div>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="btn btn-md btn-primary">{busy ? 'Saving…' : 'Save'}</button>
          {a.hasSecret && <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { const t = await post('/admin/settings/payments/alatpay-test'); setMsg({ ok: t.ok, t: t.message }) } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) } }} className="btn btn-md btn-ghost">Test connection</button>}
          {(a.hasSecret || a.businessId) && <button type="button" disabled={busy} onClick={() => confirm('Remove all ALATPay keys? Naira payments stop until you add them again.') && save({ clear: true }, 'ALATPay disconnected')} className="btn btn-md btn-ghost text-red-600">Disconnect</button>}
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-mist px-3 py-2"><div className="min-w-0 flex-1"><div className="text-[11.5px] text-ink-4">Paste into ALATPay → Business → Webhook URL</div><div className="truncate font-mono text-[12.5px]">{a.webhookUrl}</div></div><button type="button" onClick={() => navigator.clipboard?.writeText(a.webhookUrl).then(() => setMsg({ ok: true, t: 'Webhook URL copied' }))} className="btn btn-sm btn-ghost">Copy</button></div>
        <p className="text-[12.5px] text-ink-4">Secret keys are stored encrypted and never shown again. Every payment is checked with ALATPay using the secret key before an account is created, so a faked payment can't create one. When ALATPay is set up, buyers pay in naira by default; if PayKassa is also on they can pick USDT.</p>
      </form>
    </Panel>
  )
}

/* ---------- MT5 pool: add Exness demos straight from the admin page (same lines as the notepad file) ---------- */
const POOL_COLS = { login: 'login', password: 'password', server: 'server', investorpassword: 'investorPassword', investor: 'investorPassword', balanceusd: 'balanceUsd', balance: 'balanceUsd' }
function parseDemos(text, def) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  const split = (l) => l.split(/\s*[,\t;]\s*|\s+/).filter(Boolean)
  let head = ['login', 'password', 'server', 'investorPassword', 'balanceUsd']
  if (lines[0] && /login/i.test(lines[0])) {
    const named = split(lines.shift()).map((h) => POOL_COLS[h.toLowerCase()] || h)
    head = [...named, ...head.filter((h) => !named.includes(h))] // columns the header leaves out keep the usual order
  }
  return lines.map((l, i) => {
    const parts = split(l)
    const row = Object.fromEntries(parts.map((v, j) => [head[j], v]).filter(([k, v]) => k && v))
    // "login,password,server,100000": a 4th value that is only a number is the balance, not an investor password
    if (parts.length === 4 && head[3] === 'investorPassword' && /^\d+(\.\d+)?$/.test(row.investorPassword || '')) { row.balanceUsd = row.investorPassword; delete row.investorPassword }
    if (!row.balanceUsd && def.balance) row.balanceUsd = def.balance
    row.currency = def.currency
    const problem = !/^\d{5,12}$/.test(row.login || '') ? 'login must be 5 to 12 digits' : !row.password ? 'password missing' : !row.server ? 'server missing' : !/^[A-Za-z][A-Za-z0-9._-]{2,40}$/.test(row.server) && !/^[A-Za-z][A-Za-z0-9._-]{2,40}$/.test(row.password) ? 'server should look like Exness-MT5Trial10' : ''
    return { line: i + 1, row, problem }
  })
}
function AddDemos({ onDone }) {
  const [text, setText] = useState('')
  const [def, setDef] = useState({ currency: 'NGN', balance: '' })
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState(null)
  const [err, setErr] = useState('')
  const parsed = parseDemos(text, def)
  const good = parsed.filter((p) => !p.problem)
  const add = async () => {
    setBusy(true); setErr(''); setResults(null)
    try {
      const all = []
      for (let i = 0; i < good.length; i += 50) {
        const r = await post('/admin/mt5/slots', { slots: good.slice(i, i + 50).map((p) => ({ ...p.row, balanceUsd: p.row.balanceUsd ? Number(p.row.balanceUsd) : undefined })) })
        all.push(...r.results)
      }
      setResults(all); setText(''); onDone()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Panel title="Add Exness demos">
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} spellCheck={false} placeholder={'Paste the same lines as your notepad file, one demo per line:\n\nlogin,password,server\n12345678,MyPass#1,Exness-MT5Trial8\n87654321,OtherPass2,Exness-MT5Trial9,100000'} className="input h-auto py-3 font-mono text-[13px]" />
          <p className="mt-2 text-[12.5px] text-ink-4">Columns: login, password, server, then optionally the investor password and the balance. Commas, tabs or spaces all work. A header line is optional.</p>
        </div>
        <div className="space-y-3">
          <label className="block text-[13px] font-medium">Demo currency<select value={def.currency} onChange={(e) => setDef({ ...def, currency: e.target.value })} className="input mt-1"><option value="NGN">Naira (₦), matches challenge size 1:1</option><option value="USD">US dollars ($)</option></select></label>
          <label className="block text-[13px] font-medium">Balance for lines without one<input value={def.balance} onChange={(e) => setDef({ ...def, balance: e.target.value.replace(/[^\d.]/g, '') })} placeholder={def.currency === 'NGN' ? 'e.g. 100000' : 'e.g. 65'} className="input mt-1" /></label>
          <div className="rounded-xl bg-mist px-3 py-2 text-[13px]">{text.trim() ? <>{good.length} ready to add{parsed.length - good.length ? <span className="text-red-600"> · {parsed.length - good.length} with problems</span> : ''}</> : 'Nothing pasted yet.'}</div>
          {parsed.filter((p) => p.problem).slice(0, 5).map((p) => <div key={p.line} className="text-[12.5px] text-red-600">Line {p.line}: {p.problem}</div>)}
          <button disabled={busy || !good.length} onClick={add} className="btn btn-md btn-primary w-full font-bold">{busy ? 'Adding…' : `Add ${good.length || ''} demo${good.length === 1 ? '' : 's'} to the pool`}</button>
          {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
        </div>
      </div>
      {results && (
        <div className="mt-4 rounded-xl border border-line">
          <div className="border-b border-line px-4 py-2 text-[13px] font-semibold">{results.filter((r) => r.ok).length} added · {results.filter((r) => !r.ok).length} skipped</div>
          <div className="max-h-56 overflow-y-auto">{results.map((r, i) => <div key={i} className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-1.5 text-[13px] last:border-0"><span className="num">{r.login} <span className="text-ink-4">{r.server}</span></span>{r.ok ? <Pill tone="green">added · {r.currency === 'NGN' ? naira(r.balanceUsd) : `$${r.balanceUsd}`}</Pill> : <span className="text-right text-[12.5px] text-red-600">{r.error}</span>}</div>)}</div>
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-ink-4">Passwords are encrypted as soon as they reach the server and are never shown again. Buyers waiting for this size get their login as soon as a demo is added. The Server column must be the Exness server name (like Exness-MT5Trial10), not a password.</p>
    </Panel>
  )
}

/* ---------- Plans: sizes, prices and details on sale ---------- */
const MODEL_KEYS = ['two-step', 'one-step']
function Plans() {
  const s = useLoad('/admin/plans')
  const [c, setC] = useState(null)
  const [newSize, setNewSize] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (s.data) setC({ sizes: s.data.sizes, models: s.data.models, sellWithoutDemo: Boolean(s.data.sellWithoutDemo) }) }, [s.data])
  if (!c) return <div className="card p-10 text-center text-ink-4">{s.err || 'Loading…'}</div>
  const setModel = (k, patch) => setC({ ...c, models: { ...c.models, [k]: { ...c.models[k], ...patch } } })
  const setPrice = (k, size, v) => setModel(k, { prices: { ...c.models[k].prices, [size]: v === '' ? '' : Number(v.replace(/\D/g, '')) } })
  const addSize = () => {
    const n = Number(String(newSize).replace(/\D/g, ''))
    if (!(n >= 1000)) return setMsg({ ok: false, t: 'Enter a size of at least ₦1,000' })
    if (c.sizes.includes(n)) return setMsg({ ok: false, t: 'That size is already on sale' })
    setC({ ...c, sizes: [...c.sizes, n].sort((a, b) => a - b) }); setNewSize(''); setMsg(null)
  }
  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const body = { sellWithoutDemo: Boolean(c.sellWithoutDemo), sizes: c.sizes, models: Object.fromEntries(MODEL_KEYS.map((k) => { const m = c.models[k]; return [k, { name: m.name, tag: m.tag || '', short: m.short || '', blurb: m.blurb || '', targets: m.targets.map(Number), drawdown: Number(m.drawdown), split: Number(m.split), leverage: Number(m.leverage), prices: Object.fromEntries(c.sizes.map((sz) => [sz, Number(m.prices[sz]) || 0])) }] })) }
      const r = await put('/admin/plans', body); setC({ sizes: r.sizes, models: r.models, sellWithoutDemo: Boolean(r.sellWithoutDemo) }); s.reload(); setMsg({ ok: true, t: 'Saved. The site shows the new plans on the next page load.' })
    } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) }
  }
  const reset = async () => {
    if (!confirm('Go back to the default sizes, prices and plan details?')) return
    setBusy(true)
    try { const r = await post('/admin/plans/reset'); setC({ sizes: r.sizes, models: r.models, sellWithoutDemo: Boolean(r.sellWithoutDemo) }); setMsg({ ok: true, t: 'Back to the default plans.' }) } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) }
  }
  const num = 'input num h-9 px-2 text-[13.5px]'
  return (
    <div className="space-y-6">
      <Panel title="Account sizes and prices" pad={false} action={<span className="text-[12px] text-ink-4">{s.data?.meta?.custom ? `Last saved ${when(s.data.meta.updatedAt)} by ${s.data.meta.updatedBy}` : 'Using the default plans'}</span>}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-wider text-ink-4"><th className="px-4 py-2">Account size</th>{MODEL_KEYS.map((k) => <th key={k} className="px-3 py-2">{c.models[k].name} price (₦)</th>)}<th className="px-3 py-2">Free demos</th><th /></tr></thead>
            <tbody>
              {c.sizes.map((sz) => (
                <tr key={sz} className="border-b border-line/70 last:border-0">
                  <td className="px-4 py-2 font-bold">{fmtSize(sz)}<div className="num text-[11.5px] font-normal text-ink-4">{naira(sz)}</div></td>
                  {MODEL_KEYS.map((k) => <td key={k} className="px-3 py-2"><input value={c.models[k].prices[sz] ?? ''} onChange={(e) => setPrice(k, sz, e.target.value)} inputMode="numeric" className={`${num} w-32 ${!(Number(c.models[k].prices[sz]) > 0) ? 'ring-2 ring-red-300' : ''}`} /></td>)}
                  <td className="px-3 py-2">{s.data?.stock?.[sz] != null ? <Pill tone={s.data.stock[sz] ? 'green' : c.sellWithoutDemo ? 'amber' : 'red'}>{s.data.stock[sz] ? `${s.data.stock[sz]} free` : c.sellWithoutDemo ? '0 · still selling' : '0 · sold out'}</Pill> : <span className="text-ink-4">new</span>}</td>
                  <td className="px-3 py-2"><button onClick={() => c.sizes.length > 1 && setC({ ...c, sizes: c.sizes.filter((x) => x !== sz) })} className="btn btn-sm btn-ghost text-red-600">Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
          <input value={newSize} onChange={(e) => setNewSize(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && addSize()} placeholder="New size in ₦, e.g. 300000" inputMode="numeric" className="input num h-9 w-56" />
          <button onClick={addSize} className="btn btn-sm btn-ghost">Add size</button>
          <span className="text-[12px] text-ink-4">A size sells only while the MT5 pool has a free Exness demo with that balance (naira demo = same amount, dollar demo = amount ÷ USD rate).</span>
        </div>
        <label className="flex items-start gap-3 border-t border-line px-4 py-3 text-[13.5px]">
          <input type="checkbox" checked={Boolean(c.sellWithoutDemo)} onChange={(e) => setC({ ...c, sellWithoutDemo: e.target.checked })} className="mt-1 accent-brand-500" />
          <span><b>Keep selling sizes with no free demo.</b> <span className="text-ink-3">Traders can buy any size; if no demo is free, their account waits ("being set up") and gets its MT5 login automatically as soon as you add a demo of that balance. Off = those sizes show "Sold out".</span></span>
        </label>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        {MODEL_KEYS.map((k) => {
          const m = c.models[k]
          const nT = { 'two-step': 2, 'one-step': 1 }[k]
          return (
            <Panel key={k} title={m.name || k}>
              <div className="space-y-3 text-[13px]">
                <label className="block font-medium">Name<input value={m.name} maxLength={30} onChange={(e) => setModel(k, { name: e.target.value })} className="input mt-1 h-9" /></label>
                <label className="block font-medium">Badge<input value={m.tag || ''} maxLength={40} onChange={(e) => setModel(k, { tag: e.target.value })} className="input mt-1 h-9" /></label>
                <label className="block font-medium">One-line summary<input value={m.short || ''} maxLength={80} onChange={(e) => setModel(k, { short: e.target.value })} className="input mt-1 h-9" /></label>
                <label className="block font-medium">Description <span className="font-normal text-ink-4">(blank = written from the rules)</span><textarea value={m.blurb || ''} maxLength={400} rows={3} onChange={(e) => setModel(k, { blurb: e.target.value })} className="input mt-1 h-auto py-2" /></label>
                {nT > 0 && (
                  <div className={`grid gap-2 ${nT === 2 ? 'grid-cols-2' : ''}`}>
                    {Array.from({ length: nT }, (_, i) => <label key={i} className="block font-medium">{nT === 2 ? `Phase ${i + 1} target %` : 'Profit target %'}<input value={m.targets[i] ?? ''} onChange={(e) => { const t = [...m.targets]; t[i] = e.target.value.replace(/[^\d.]/g, ''); setModel(k, { targets: t.slice(0, nT) }) }} className={`${num} mt-1 w-full`} /></label>)}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <label className="block font-medium">Drawdown %<input value={m.drawdown} onChange={(e) => setModel(k, { drawdown: e.target.value.replace(/[^\d.]/g, '') })} className={`${num} mt-1 w-full`} /></label>
                  <label className="block font-medium">Split %<input value={m.split} onChange={(e) => setModel(k, { split: e.target.value.replace(/[^\d.]/g, '') })} className={`${num} mt-1 w-full`} /></label>
                  <label className="block font-medium">Leverage 1:<input value={m.leverage} onChange={(e) => setModel(k, { leverage: e.target.value.replace(/\D/g, '') })} className={`${num} mt-1 w-full`} /></label>
                </div>
              </div>
            </Panel>
          )
        })}
      </div>
      {msg && <div className={`rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy} onClick={save} className="btn btn-md btn-primary font-bold">{busy ? 'Saving…' : 'Save plans'}</button>
        <button disabled={busy} onClick={reset} className="btn btn-md btn-ghost">Reset to defaults</button>
        <span className="text-[12.5px] text-ink-4">Changes apply to new purchases. Accounts already bought keep the rules they started with.</span>
      </div>
    </div>
  )
}

/* ---------- KYC review: documents, approve or reject ---------- */
const DOC = { passport: 'Passport', nin: 'National ID / NIN', drivers_licence: 'Driver’s licence' }
function KycDoc({ f }) {
  if (!f.fileId) return <div className="grid aspect-[1.4] place-items-center rounded-xl bg-mist p-3 text-center text-[12px] text-ink-4">{f.kind}: uploaded before this update, file not kept</div>
  const url = `/api/admin/kyc/file/${f.fileId}`
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-line bg-mist">
      {f.mime === 'application/pdf'
        ? <div className="grid aspect-[1.4] place-items-center text-[13px] font-semibold text-brand-700">Open PDF</div>
        : <img src={url} alt={f.kind} loading="lazy" className="aspect-[1.4] w-full object-cover transition group-hover:scale-[1.03]" />}
      <div className="border-t border-line bg-white px-2 py-1 text-[11.5px] font-semibold capitalize">{f.kind}</div>
    </a>
  )
}
function KycCard({ u, onDone }) {
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [busy, setBusy] = useState(false)
  const k = u.kyc || {}
  const act = async (status) => {
    if (status === 'rejected' && !reason.trim()) return setRejecting(true)
    setBusy(true)
    try { await post(`/admin/users/${u._id}/kyc`, { status, note: status === 'rejected' ? reason.trim() : undefined }); onDone() } catch (e) { alert(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="font-bold">{k.legalName || who(u)}</div><div className="text-[12.5px] text-ink-4">{u.email} · signed up as {who(u)}</div></div>
        <Pill tone={TONE[k.status] || 'gray'}>{k.status}</Pill>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
        {[['Document', DOC[k.docType] || k.docType], ['Date of birth', k.dob], ['Nationality', k.nationality], ['Submitted', when(k.submittedAt)]].map(([a, b]) => <div key={a} className="rounded-lg bg-mist px-3 py-2"><div className="text-[11px] text-ink-4">{a}</div><div className="font-semibold">{b || '—'}</div></div>)}
      </div>
      {k.address && <div className="mt-2 rounded-lg bg-mist px-3 py-2 text-[13px]"><span className="text-[11px] text-ink-4">Address </span>{k.address}</div>}
      <div className="mt-3 grid grid-cols-3 gap-2">{(k.files || []).map((f, i) => <KycDoc key={i} f={f} />)}{!(k.files || []).length && <div className="col-span-3 text-[13px] text-ink-4">No documents uploaded.</div>}</div>
      {k.status === 'rejected' && k.note && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">Rejected: {k.note}</div>}
      {rejecting && <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} placeholder="Tell them what to fix, e.g. the photo is blurry, please upload again." className="input mt-3 h-auto py-2 text-[13px]" />}
      <div className="mt-3 flex flex-wrap gap-2">
        {k.status !== 'approved' && <button disabled={busy} onClick={() => act('approved')} className="btn btn-sm btn-primary font-bold">Approve</button>}
        {k.status !== 'rejected' && <button disabled={busy} onClick={() => act('rejected')} className="btn btn-sm btn-ghost text-red-600">{rejecting ? 'Send rejection' : k.status === 'approved' ? 'Revoke' : 'Reject'}</button>}
        {rejecting && <button onClick={() => { setRejecting(false); setReason('') }} className="btn btn-sm btn-ghost">Cancel</button>}
      </div>
    </div>
  )
}
function Kyc() {
  const [status, setStatus] = useState('pending')
  const k = useLoad(`/admin/kyc?status=${status}`, [status])
  const n = k.data?.counts || {}
  return (
    <div className="space-y-4">
      <Segmented id="kyc-filter" size="sm" options={[['pending', `To review (${n.pending ?? '…'})`], ['approved', `Approved (${n.approved ?? '…'})`], ['rejected', `Rejected (${n.rejected ?? '…'})`]]} value={status} onChange={setStatus} />
      {k.err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{k.err}</div>}
      <div className="grid gap-4 xl:grid-cols-2">{(k.data?.users || []).map((u) => <KycCard key={u._id} u={u} onDone={k.reload} />)}</div>
      {k.data && !k.data.users.length && <div className="card p-10 text-center text-[14px] text-ink-4">{status === 'pending' ? 'No KYC waiting for review.' : `No ${status} KYC.`}</div>}
    </div>
  )
}

/* ---------- Wipe all data ---------- */
function Wipe() {
  const [f, setF] = useState({ confirm: '', password: '', pool: false, settings: false })
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState(null)
  const [err, setErr] = useState('')
  const go = async () => {
    if (!confirm('Last check: delete all traders, accounts, orders, payouts, tickets and KYC? This cannot be undone.')) return
    setBusy(true); setErr('')
    try { const r = await post('/admin/wipe', f); setOut(r.deleted); setF({ confirm: '', password: '', pool: false, settings: false }) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Panel title="Wipe all data">
      <div className="max-w-2xl space-y-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13.5px] text-red-800">
          <div className="font-bold">This permanently deletes, and cannot be undone:</div>
          <ul className="mt-2 list-disc space-y-0.5 pl-5">
            <li>every trader account (sign-ups), with their KYC documents</li>
            <li>all challenges and trading accounts, trades and history</li>
            <li>all orders and payments, withdrawals and certificates</li>
            <li>support tickets, notifications, affiliate data and account requests</li>
          </ul>
          <div className="mt-2">Admin logins are kept so you can still sign in.</div>
        </div>
        <label className="flex items-start gap-2 text-[13.5px]"><input type="checkbox" checked={f.pool} onChange={(e) => setF({ ...f, pool: e.target.checked })} className="mt-1" /><span><b>Also delete the MT5 pool</b> (every Exness demo login). If unticked, demos in use are marked "used" so you can reset and reuse them.</span></label>
        <label className="flex items-start gap-2 text-[13.5px]"><input type="checkbox" checked={f.settings} onChange={(e) => setF({ ...f, settings: e.target.checked })} className="mt-1" /><span><b>Also reset settings</b>: payment keys (ALATPay, PayKassa) and plans go back to defaults.</span></label>
        <label className="block text-[13px] font-medium">Type <span className="font-mono font-bold">WIPE EVERYTHING</span> to confirm<input value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} className="input mt-1" autoComplete="off" /></label>
        <label className="block text-[13px] font-medium">Your admin password<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="input mt-1" autoComplete="current-password" /></label>
        {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
        <button disabled={busy || f.confirm !== 'WIPE EVERYTHING' || !f.password} onClick={go} className="btn btn-md w-full bg-red-600 font-bold text-white hover:bg-red-700 disabled:opacity-40">{busy ? 'Wiping…' : 'Wipe all data'}</button>
        {out && <div className="rounded-xl bg-emerald-50 p-4 text-[13px] text-emerald-900"><div className="font-bold">Done. The site is clean.</div><div className="mt-1">{Object.entries(out).map(([k, v]) => `${k}: ${v}`).join(' · ')}</div></div>}
      </div>
    </Panel>
  )
}

/* ---------- Discount codes ---------- */
function Discounts() {
  const l = useLoad('/admin/promos')
  const blank = { code: '', percent: '10', maxUses: '', expiresAt: '', banner: false, note: '' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const create = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try {
      const r = await post('/admin/promos', { code: f.code.trim() || undefined, percent: Number(f.percent), maxUses: f.maxUses ? Number(f.maxUses) : 0, expiresAt: f.expiresAt || null, banner: f.banner, note: f.note || undefined })
      setMsg({ ok: true, t: `${r.promo.code} created: ${r.promo.percent}% off.` }); setF(blank); l.reload()
    } catch (x) { setMsg({ ok: false, t: x.message }) } finally { setBusy(false) }
  }
  const upd = async (p, body) => { try { await put(`/admin/promos/${p._id}`, body); l.reload() } catch (x) { alert(x.message) } }
  const remove = async (p) => { if (!confirm(`Delete ${p.code}? People can't use it any more.`)) return; try { await api(`/admin/promos/${p._id}`, { method: 'DELETE' }); l.reload() } catch (x) { alert(x.message) } }
  const state = (p) => !p.active ? ['gray', 'off'] : p.expiresAt && new Date(p.expiresAt) < new Date() ? ['red', 'expired'] : p.maxUses && p.uses >= p.maxUses ? ['red', 'used up'] : ['green', 'active']
  const rows = (l.data?.promos || []).map((p) => {
    const [tone, label] = state(p)
    return (
      <Row key={p._id}>
        <Td className="font-mono font-bold">{p.code}{p.banner && <div className="mt-1"><Pill tone="blue">site banner</Pill></div>}</Td>
        <Td className="num font-bold">{p.percent}%</Td>
        <Td className="num">{p.uses}{p.maxUses ? ` / ${p.maxUses}` : ' / ∞'}</Td>
        <Td className="text-ink-3">{p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never'}</Td>
        <Td><Pill tone={tone}>{label}</Pill>{p.note && <div className="mt-1 text-[12px] text-ink-4">{p.note}</div>}</Td>
        <Td>
          <div className="flex flex-wrap gap-1">
            <button onClick={() => navigator.clipboard?.writeText(p.code)} className="btn btn-sm btn-ghost">Copy</button>
            <button onClick={() => upd(p, { active: !p.active })} className="btn btn-sm btn-ghost">{p.active ? 'Turn off' : 'Turn on'}</button>
            <button onClick={() => upd(p, { banner: !p.banner })} className="btn btn-sm btn-ghost">{p.banner ? 'Hide banner' : 'Show in banner'}</button>
            <button onClick={() => remove(p)} className="btn btn-sm btn-ghost text-red-600">Delete</button>
          </div>
        </Td>
      </Row>
    )
  })
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Panel title="New discount code">
        <form onSubmit={create} className="space-y-3 text-[13px]">
          <label className="block font-medium">Code <span className="font-normal text-ink-4">(leave blank to generate one)</span><input value={f.code} maxLength={24} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} placeholder="e.g. EASTER30" className="input mt-1 font-mono uppercase" /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block font-medium">% off<input required type="number" min="1" max="95" value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} className="input mt-1" /></label>
            <label className="block font-medium">Max uses <span className="font-normal text-ink-4">(blank = ∞)</span><input type="number" min="1" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} className="input mt-1" /></label>
          </div>
          <label className="block font-medium">Ends on <span className="font-normal text-ink-4">(optional)</span><input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} className="input mt-1" /></label>
          <label className="block font-medium">Note <span className="font-normal text-ink-4">(only admins see it)</span><input value={f.note} maxLength={200} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Twitter Space giveaway" className="input mt-1" /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.banner} onChange={(e) => setF({ ...f, banner: e.target.checked })} className="accent-brand-500" />Show this code in the site banner</label>
          <button disabled={busy} className="btn btn-md btn-primary w-full font-bold">{busy ? 'Creating…' : f.code.trim() ? `Create ${f.code}` : 'Generate a code'}</button>
          {msg && <div className={`rounded-lg px-3 py-2 ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
          <p className="text-[12px] text-ink-4">Codes take the % off the challenge fee at checkout. A use counts when the order is paid. Only one code can be in the banner; it shows across the site and is filled in at checkout.</p>
        </form>
      </Panel>
      <Panel title={`Discount codes (${l.data?.promos?.length ?? '…'})`} pad={false}>
        <Table head={['Code', 'Off', 'Used', 'Ends', 'Status', '']} rows={rows} empty={l.loading ? 'Loading…' : 'No codes yet.'} />
      </Panel>
    </div>
  )
}

/* ---------- Email usage: today against the daily limit, and the latest emails ---------- */
const MAIL_KIND = { verify: 'Welcome + verify', reset: 'Password reset', purchase: 'Payment confirmed', mt5: 'MT5 login', pass: 'Step passed', payout: 'Payout', kyc: 'KYC', breach: 'Account closed', security: 'Password changed', test: 'Test' }
function EmailUsage({ s, onRefresh }) {
  if (!s) return null
  const pct = Math.min(100, Math.round((s.today / Math.max(1, s.limit)) * 100))
  const tone = pct >= 95 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-brand-500'
  return (
    <>
      <Panel title="Today" action={<button onClick={onRefresh} className="btn btn-sm btn-ghost"><RefreshCw size={14} />Refresh</button>}>
        <div className="flex items-end justify-between"><div className="num text-[30px] font-black">{s.today}<span className="text-[16px] font-semibold text-ink-4"> / {s.limit}</span></div><div className="text-[12.5px] text-ink-4">resets at midnight UTC (1am in Nigeria)</div></div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-mist"><div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} /></div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[12.5px]">
          <div className="rounded-xl bg-mist p-2"><div className="num text-[17px] font-black">{s.queued}</div>waiting (sent when there's room)</div>
          <div className="rounded-xl bg-mist p-2"><div className="num text-[17px] font-black">{s.skippedToday}</div>skipped (low priority)</div>
          <div className="rounded-xl bg-mist p-2"><div className={`num text-[17px] font-black ${s.failedToday ? 'text-red-600' : ''}`}>{s.failedToday}</div>failed today</div>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-4">Verification and password reset always come first. Payments, MT5 logins, passes and payouts go out until the limit, then wait for the next day. KYC and security notices stop at 95%.</p>
      </Panel>
      <Panel title="Latest emails" pad={false}>
        <div className="max-h-[360px] overflow-y-auto">
          {(s.recent || []).map((m, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-line/70 px-4 py-2.5 text-[13px] last:border-0">
              <Pill tone={m.status === 'sent' ? 'green' : m.status === 'queued' ? 'amber' : m.status === 'failed' ? 'red' : 'gray'}>{m.status}</Pill>
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{MAIL_KIND[m.kind] || m.kind} · <span className="font-normal text-ink-3">{m.to}</span></div>{m.reason && m.status !== 'sent' && <div className="truncate text-[12px] text-ink-4">{m.reason}</div>}</div>
              <div className="shrink-0 text-[12px] text-ink-4">{when(m.at)}</div>
            </div>
          ))}
          {!s.recent?.length && <div className="px-4 py-8 text-center text-[13px] text-ink-4">No emails yet.</div>}
        </div>
      </Panel>
    </>
  )
}

/* ---------- Email (Brevo): API key, sender, test ---------- */
function Email() {
  const e = useLoad('/admin/settings/email')
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (e.data) setF({ senderEmail: e.data.senderEmail || 'no-reply@cera.ng', senderName: e.data.senderName || 'Cera Funded', replyTo: e.data.replyTo || '', siteUrl: e.data.siteUrl || 'https://cera.ng', dailyLimit: String(e.data.dailyLimit || 300), apiKey: '' }) }, [e.data])
  if (!f) return <div className="card p-10 text-center text-ink-4">{e.err || 'Loading…'}</div>
  const d = e.data
  const save = async (body, ok) => { setBusy(true); setMsg(null); try { await put('/admin/settings/email', body); setF((x) => ({ ...x, apiKey: '' })); e.reload(); setMsg({ ok: true, t: ok }) } catch (x) { setMsg({ ok: false, t: x.message }) } finally { setBusy(false) } }
  const test = async () => { setBusy(true); setMsg(null); try { const r = await post('/admin/settings/email/test'); setMsg({ ok: r.ok, t: r.message }) } catch (x) { setMsg({ ok: false, t: x.message }) } finally { setBusy(false) } }
  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
      <Panel title="Email (Brevo)" action={<Pill tone={d.live ? 'green' : 'amber'}>{d.live ? 'sending' : 'not set up'}</Pill>}>
        <form autoComplete="off" onSubmit={(ev) => { ev.preventDefault(); save({ senderEmail: f.senderEmail, senderName: f.senderName, replyTo: f.replyTo, siteUrl: f.siteUrl, dailyLimit: Number(f.dailyLimit) || 300, ...(f.apiKey.trim() ? { apiKey: f.apiKey } : {}) }, 'Email settings saved') }} className="space-y-3">
          <label className="block text-[13px] font-medium">Brevo API key {d.hasKey && <span className="font-normal text-ink-4">(saved key ends in <b className="font-mono text-ink-2">…{d.keyEnd}</b>; leave blank to keep it)</span>}
            {/* a plain text box shown as dots: browsers don't auto-fill saved passwords into it */}
            <input type="text" name="brevo-api-key" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-lpignore="true" data-1p-ignore="true" data-form-type="other"
              value={f.apiKey} onChange={(x) => setF({ ...f, apiKey: x.target.value.trim() })} placeholder={d.hasKey ? 'Paste a new key to replace it' : 'API key (starts with xkeysib-)'} className="input mt-1 font-mono" style={{ WebkitTextSecurity: f.apiKey ? 'disc' : 'none' }} />
          </label>
          {d.hasKey && !d.keyLooksRight && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">The saved key isn't a Brevo API key (it doesn't start with xkeysib-). Your browser may have filled in a saved password. Paste the API key again and Save.</div>}
          {d.hasKey && <p className="text-[12px] text-ink-4">In Brevo &gt; SMTP &amp; API &gt; API keys, the key you use should end in the same characters (…{d.keyEnd}).</p>}
          {d.unreadable && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">The saved key can't be read any more (the server's SECRETS_KEY changed). Paste it again.</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">Send from<input type="email" value={f.senderEmail} onChange={(x) => setF({ ...f, senderEmail: x.target.value })} className="input mt-1" /></label>
            <label className="block text-[13px] font-medium">Sender name<input value={f.senderName} maxLength={60} onChange={(x) => setF({ ...f, senderName: x.target.value })} className="input mt-1" /></label>
          </div>
          <label className="block text-[13px] font-medium">Replies go to <span className="font-normal text-ink-4">(optional, e.g. support@cera.ng)</span><input type="email" value={f.replyTo} onChange={(x) => setF({ ...f, replyTo: x.target.value })} className="input mt-1" /></label>
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <label className="block text-[13px] font-medium">Site address for links in emails<input value={f.siteUrl} onChange={(x) => setF({ ...f, siteUrl: x.target.value })} placeholder="https://cera.ng" className="input mt-1" /></label>
            <label className="block text-[13px] font-medium">Daily limit<input type="number" min="10" value={f.dailyLimit} onChange={(x) => setF({ ...f, dailyLimit: x.target.value })} className="input mt-1" /></label>
          </div>
          <p className="text-[12px] text-ink-4">Brevo free = 300 emails a day. Raise this only if you upgrade your Brevo plan.</p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn btn-md btn-primary font-bold">{busy ? 'Saving…' : 'Save'}</button>
            {d.live && <button type="button" disabled={busy} onClick={test} className="btn btn-md btn-ghost">Send test email to me</button>}
            {(d.hasKey || d.senderEmail) && <button type="button" disabled={busy} onClick={() => confirm('Turn email off and remove the Brevo key?') && save({ clear: true }, 'Email turned off')} className="btn btn-md btn-ghost text-red-600">Disconnect</button>}
          </div>
          {msg && <div className={`rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
          <p className="text-[12.5px] text-ink-4">The key is stored encrypted and never shown again. Emails go out through Brevo's API (works on Render's free plan, which blocks SMTP).</p>
        </form>
      </Panel>
      <div className="space-y-6">
        <EmailUsage s={d.stats} onRefresh={e.reload} />
      </div>
    </div>
  )
}

// Partner announcement graphic (also on the Affiliate manager page)
function PartnerGraphic() {
  const team = useLoad('/manager/overview')
  return <Panel title="Partner announcement graphic"><PartnerCard affiliates={team.data?.rows || []} /></Panel>
}

const TABS = { overview: ['Overview', Overview], payouts: ['Withdrawals', Payouts], grants: ['Add account', Grants], support: ['Support', Support], affiliates: ['Affiliates', Affiliates], graphic: ['Partner graphic', PartnerGraphic], payments: ['Payments', Payments], discounts: ['Discounts', Discounts], email: ['Email', Email], accounts: ['Accounts', Accounts], pool: ['MT5 pool', Pool], plans: ['Plans', Plans], kyc: ['KYC', Kyc], users: ['Users', Users], wipe: ['Wipe data', Wipe] }

export default function Admin() {
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')
  if (user && user.role !== 'admin') return <Navigate to="/dashboard" replace />
  const View = TABS[tab][1]
  return (
    <>
      <DashTitle title="Admin" sub="Run Cera Funded: withdrawals, accounts, support, affiliates, payments, plans, KYC and demos." />
      <div className="-mx-1 mb-6 overflow-x-auto px-1 pb-1"><Segmented id="admin-tab" size="sm" options={Object.entries(TABS).map(([k, [l]]) => [k, l])} value={tab} onChange={setTab} /></div>
      <View key={tab} />
    </>
  )
}
