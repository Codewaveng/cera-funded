import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { Segmented } from '../../components/PlanPicker'
import { useAuth } from '../../lib/auth'
import { get, post, put } from '../../lib/api'
import { fmtSize, fmtMoney } from '../../data/plans'

// Admin console: business overview, Exness demo pool, trader accounts, payouts and KYC.
// Every call goes to /api/admin/*, which the server only answers for admin accounts.
const naira = (n) => fmtMoney(Math.round(Number(n) || 0))
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
const who = (u) => (u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email : '—')
const Pill = ({ tone = 'gray', children }) => {
  const c = { green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-800', red: 'bg-red-50 text-red-700', blue: 'bg-sky-50 text-sky-700', gray: 'bg-mist text-ink-3' }[tone]
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-bold ${c}`}>{children}</span>
}
const TONE = { active: 'green', funded: 'green', paid: 'green', approved: 'green', breached: 'red', rejected: 'red', closed: 'gray', review: 'amber', pending: 'amber', provisioning: 'amber', awaiting_link: 'amber', free: 'green', assigned: 'blue', used: 'gray', broken: 'red' }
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
        <Stat k="Payouts to review" v={d ? d.payoutsInReview : '…'} />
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
      <Table head={['Challenge', 'Demo balance', 'Available', 'In use', 'Used up', 'Retired']} rows={rows} empty="No demos in the pool yet. Add them with npm run pool -- add demos.csv on the Windows PC." />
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
  const rows = (a.data?.accounts || []).map((x) => (
    <Row key={x._id}><Td className="font-bold">{x.code}</Td><Td>{who(x.user)}<div className="text-[12px] text-ink-4">{x.user?.email}</div></Td><Td>{x.market} · {x.model}</Td><Td className="num">{fmtSize(x.size)}</Td>
      <Td className="num">{naira(x.equity)}<div className={`text-[12px] ${x.equity >= x.size ? 'text-emerald-600' : 'text-red-600'}`}>{((x.equity / x.size - 1) * 100).toFixed(2)}%</div></Td>
      <Td><Pill tone={TONE[x.status]}>{x.status}</Pill><div className="mt-1 text-[12px] text-ink-4">{x.phase}</div></Td><Td className="text-[12.5px]">{x.mt5?.login ? `${x.mt5.login}` : '—'}{x.mt5?.lastError && <div className="text-red-600">{x.mt5.lastError}</div>}</Td></Row>
  ))
  return (
    <Panel title="Trader accounts" pad={false} action={<select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="">All</option><option value="active">Active</option><option value="provisioning">Provisioning</option><option value="awaiting_link">Waiting for demo</option><option value="breached">Breached</option><option value="closed">Closed</option></select>}>
      <Table head={['Code', 'Trader', 'Plan', 'Size', 'Equity', 'Status', 'MT5']} rows={rows} empty={a.loading ? 'Loading…' : 'No accounts.'} />
    </Panel>
  )
}

function Payouts() {
  const [status, setStatus] = useState('review')
  const p = useLoad(`/admin/payouts?status=${status}`, [status])
  const act = async (ref, action) => {
    const note = action === 'reject' ? prompt('Reason shown to the trader:', 'Please contact support.') : action === 'paid' ? prompt('Transfer reference (optional):', '') : undefined
    if (note === null) return
    try { await post(`/admin/payouts/${ref}/${action}`, { note }); p.reload() } catch (e) { alert(e.message) }
  }
  const rows = (p.data?.payouts || []).map((x) => (
    <Row key={x._id}><Td className="font-bold">{x.reference}</Td><Td>{who(x.user)}<div className="text-[12px] text-ink-4">{x.user?.email}</div></Td><Td>{x.account?.code}<div className="text-[12px] text-ink-4">{x.account && fmtSize(x.account.size)}</div></Td>
      <Td className="num font-bold">{naira(x.amount)}<div className="text-[12px] font-normal text-ink-4">gross {naira(x.gross)}</div></Td>
      <Td className="text-[12.5px]">{x.method?.type === 'bank' ? <>{x.method.bankName}<br />{x.method.accountNumber}<br />{x.method.accountName}</> : <>USDT<br />{x.method?.address}</>}</Td>
      <Td><Pill tone={TONE[x.status]}>{x.status}</Pill><div className="mt-1 text-[12px] text-ink-4">{when(x.createdAt)}</div></Td>
      <Td className="space-y-1">{x.status === 'review' && <button onClick={() => act(x.reference, 'approve')} className="btn btn-sm btn-primary w-full">Approve</button>}{x.status === 'approved' && <button onClick={() => act(x.reference, 'paid')} className="btn btn-sm btn-primary w-full">Mark paid</button>}{['review', 'approved'].includes(x.status) && <button onClick={() => act(x.reference, 'reject')} className="btn btn-sm btn-ghost w-full text-red-600">Reject</button>}</Td></Row>
  ))
  return (
    <Panel title="Payouts" pad={false} action={<select value={status} onChange={(e) => setStatus(e.target.value)} className="input h-9 w-auto text-[13px]"><option value="review">To review</option><option value="approved">Approved, not paid</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="">All</option></select>}>
      <Table head={['Reference', 'Trader', 'Account', 'Amount', 'Pay to', 'Status', '']} rows={rows} empty={p.loading ? 'Loading…' : 'Nothing here.'} />
    </Panel>
  )
}

function Users() {
  const u = useLoad('/admin/users')
  const kyc = async (id, status) => {
    const note = status === 'rejected' ? prompt('What should they fix?', 'Document is unclear, please upload again.') : undefined
    if (note === null) return
    try { await post(`/admin/users/${id}/kyc`, { status, note }); u.reload() } catch (e) { alert(e.message) }
  }
  const list = u.data?.users || []
  const rows = [...list].sort((a, b) => (b.kyc?.status === 'pending') - (a.kyc?.status === 'pending')).map((x) => (
    <Row key={x._id}><Td className="font-bold">{who(x)}<div className="text-[12px] font-normal text-ink-4">{x.email}</div></Td><Td>{x.role === 'admin' ? <Pill tone="blue">admin</Pill> : 'trader'}</Td><Td className="text-ink-3">{when(x.createdAt)}</Td>
      <Td><Pill tone={TONE[x.kyc?.status] || 'gray'}>{x.kyc?.status || 'none'}</Pill>{x.kyc?.legalName && <div className="mt-1 text-[12px] text-ink-4">{x.kyc.legalName} · {x.kyc.docType}</div>}</Td>
      <Td>{x.kyc?.status === 'pending' && <div className="flex gap-1"><button onClick={() => kyc(x._id, 'approved')} className="btn btn-sm btn-primary">Approve</button><button onClick={() => kyc(x._id, 'rejected')} className="btn btn-sm btn-ghost text-red-600">Reject</button></div>}</Td></Row>
  ))
  return <Panel title={`Users (${list.length})`} pad={false}><Table head={['Name', 'Role', 'Joined', 'KYC', '']} rows={rows} empty={u.loading ? 'Loading…' : 'No users.'} /></Panel>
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
            <p className="mt-1 text-[13.5px] text-ink-3">{d.freeCheckout ? 'Nobody is charged; challenges are created straight away.' : live ? 'Buyers pay in crypto through PayKassa.' : 'No payment method is set up yet, so nobody can buy. Add PayKassa below or switch free checkout on.'}</p>
          </div>
          <button disabled={busy} onClick={() => { if (d.freeCheckout || confirm('Switch free checkout ON? Everyone gets challenges without paying until you switch it off.')) save({ freeCheckout: !d.freeCheckout }, `Free checkout switched ${d.freeCheckout ? 'off' : 'on'}`) }}
            className={`relative h-9 w-16 shrink-0 rounded-full transition ${d.freeCheckout ? 'bg-brand-500' : 'bg-line'}`} aria-label="Toggle free checkout" role="switch" aria-checked={d.freeCheckout}>
            <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${d.freeCheckout ? 'left-8' : 'left-1'}`} />
          </button>
        </div>
      </Panel>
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

const TABS = { overview: ['Overview', Overview], payments: ['Payments', Payments], pool: ['MT5 pool', Pool], accounts: ['Accounts', Accounts], payouts: ['Payouts', Payouts], users: ['Users & KYC', Users] }

export default function Admin() {
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')
  if (user && user.role !== 'admin') return <Navigate to="/dashboard" replace />
  const View = TABS[tab][1]
  return (
    <>
      <DashTitle title="Admin" sub="Run Cera Funded: demos, traders, payouts and verification." action={<Segmented id="admin-tab" options={Object.entries(TABS).map(([k, [l]]) => [k, l])} value={tab} onChange={setTab} />} />
      <View key={tab} />
    </>
  )
}
