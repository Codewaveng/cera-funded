import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { Segmented } from '../../components/PlanPicker'
import { useAuth } from '../../lib/auth'
import { get, post } from '../../lib/api'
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
    <Row key={s.balanceUsd}><Td className="font-bold">{fmtSize(Math.round(s.balanceUsd * rate / 100000) * 100000)}</Td><Td className="num">${s.balanceUsd}</Td><Td><Pill tone={s.free ? 'green' : 'red'}>{s.free} free</Pill></Td><Td>{s.assigned}</Td><Td>{s.used}</Td><Td>{s.broken}</Td></Row>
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
    <Row key={s._id}><Td className="num font-bold">{s.login}</Td><Td>{s.server}</Td><Td className="num">${s.balanceUsd}</Td><Td><Pill tone={TONE[s.status]}>{s.status}</Pill></Td><Td className="text-ink-3">{when(s.assignedAt)}</Td>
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

const TABS = { overview: ['Overview', Overview], pool: ['MT5 pool', Pool], accounts: ['Accounts', Accounts], payouts: ['Payouts', Payouts], users: ['Users & KYC', Users] }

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
