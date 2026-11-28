import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Download, Share2, Upload, Camera, ShieldCheck, FileCheck2, Wallet, Bell, AlertTriangle, Award, Settings2, X, Trash2, ExternalLink, Landmark, Clock3 } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { Pill, Field } from '../../components/ui'
import { Segmented } from '../../components/PlanPicker'
import { Counter, Stagger, item } from '../../components/motion'
import { Coin } from '../../components/Icons'
import Certificate, { downloadSvgPng, certUrl } from '../../components/Certificate'
import { useApi, useAuth } from '../../lib/auth'
import { post, patch, del, upload } from '../../lib/api'
import { naira } from '../../data/plans'

const errText = (e) => (e?.details ? Object.values(e.details).flat()[0] : e?.message) || 'Something went wrong'
const Spinner = () => <div className="grid min-h-[30vh] place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>

/* ---------- Payouts ---------- */
export { default as DashPayouts } from './DashPayouts'

/* ---------- Certificates ---------- */
function CertCard({ c, name, onOpen }) {
  const ref = useRef(null)
  const [copied, setCopied] = useState(false)
  return (
    <motion.div variants={item} className="card group p-3 transition hover:shadow-lift">
      <button onClick={() => onOpen(c)} className="block w-full overflow-hidden rounded-xl transition group-hover:scale-[1.01]"><Certificate cert={c} name={name} svgRef={ref} /></button>
      <div className="flex items-center justify-between px-2 pb-1 pt-3">
        <div><div className="text-[14.5px] font-bold">{c.title || c.kind}</div><div className="num text-[12.5px] text-ink-4">{c.code}</div></div>
        <div className="flex gap-1">
          <button onClick={() => downloadSvgPng(ref.current, `${c.code}.png`)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist" aria-label="Download PNG"><Download size={16} /></button>
          <button onClick={() => { navigator.clipboard?.writeText(certUrl(c.code)); setCopied(true); setTimeout(() => setCopied(false), 1300) }} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist" aria-label="Copy verify link">{copied ? <Check size={16} className="text-brand-600" /> : <Share2 size={16} />}</button>
        </div>
      </div>
    </motion.div>
  )
}

export function Certificates() {
  const { user } = useAuth()
  const { data } = useApi('/certificates')
  const [open, setOpen] = useState(null)
  const bigRef = useRef(null)
  const name = user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim()
  const list = data?.certificates || []
  return (
    <>
      <DashTitle title="Certificates" sub="Every phase passed and every payout earns a certificate with a QR code anyone can scan to verify." />
      {!data ? <Spinner /> : !list.length ? (
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <Award size={36} className="text-brand-500" />
          <div className="text-[18px] font-black">No certificates yet</div>
          <p className="max-w-md text-[14px] text-ink-3">Pass Phase 1, get funded or get paid and your certificate appears here, ready to download and share.</p>
          <div className="mt-4 w-full max-w-xl opacity-80"><Certificate cert={{ code: 'CERTSAMPLE', kind: 'payout', amount: 842600, createdAt: Date.now(), meta: { market: 'crypto' } }} name={name || 'Your name'} /></div>
          <span className="text-[12px] text-ink-4">Preview of a payout certificate</span>
        </div>
      ) : (
        <Stagger className="grid gap-5 lg:grid-cols-2">
          {list.map((c) => <CertCard key={c.code} c={c} name={c.displayName || name} onOpen={setOpen} />)}
        </Stagger>
      )}
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div initial={{ scale: 0.94, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96 }} className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
              <Certificate cert={open} name={open.displayName || name} svgRef={bigRef} />
              <div className="mt-4 flex justify-center gap-2">
                <button onClick={() => downloadSvgPng(bigRef.current, `${open.code}.png`, 2)} className="btn btn-md btn-lime font-bold"><Download size={16} />Download PNG</button>
                <a href={`/verify/${open.code}`} target="_blank" rel="noreferrer" className="btn btn-md border border-white/20 text-white"><ExternalLink size={16} />Verify page</a>
                <button onClick={() => setOpen(null)} className="btn btn-md border border-white/20 text-white"><X size={16} />Close</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/* ---------- KYC ---------- */
function FileDrop({ name, label, hint, accept = 'image/*,.pdf', capture }) {
  const [file, setFile] = useState(null)
  return (
    <label className={`group flex aspect-[1.6] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${file ? 'border-brand-500 bg-brand-50/60' : 'border-line bg-mist/50 hover:border-brand-400 hover:bg-brand-50/50'}`}>
      <input name={name} type="file" accept={accept} capture={capture} className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      {file ? <FileCheck2 className="text-brand-600" /> : name === 'selfie' ? <Camera className="text-ink-4 transition group-hover:text-brand-600" /> : <Upload className="text-ink-4 transition group-hover:-translate-y-0.5 group-hover:text-brand-600" />}
      <div className="mt-2 text-[14px] font-bold">{file ? file.name.slice(0, 28) : label}</div>
      <div className="text-[12px] text-ink-4">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : hint}</div>
    </label>
  )
}

export function Kyc() {
  const { user, refresh } = useAuth()
  const [docType, setDocType] = useState('nin')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const status = user?.kyc?.status || 'none'
  const submit = async (e) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set('docType', docType)
    setBusy(true); setErr('')
    try { await upload('/me/kyc', fd); await refresh(); setTimeout(refresh, 6000) } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
  }
  if (status === 'pending' || status === 'approved') {
    const ok = status === 'approved'
    return (
      <>
        <DashTitle title="Verification (KYC)" sub="Required before your first payout." />
        <div className="card flex flex-col items-center p-12 text-center">
          <div className={`grid h-16 w-16 place-items-center rounded-full ${ok ? 'bg-brand-500 text-white shadow-glow' : 'bg-amber-50 text-amber-600'}`}>{ok ? <ShieldCheck size={30} /> : <Clock3 size={30} />}</div>
          <h3 className="mt-5 text-[22px] font-black">{ok ? 'You are verified' : 'Documents in review'}</h3>
          <p className="mt-1 max-w-md text-[14px] text-ink-3">{ok ? 'Withdrawals are unlocked on all your funded accounts.' : 'Most checks finish in under 10 minutes. We will notify you here and by email.'}</p>
          <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-2 text-left text-[13px]">
            {[['Name', user.kyc.legalName], ['Document', { passport: 'Passport', nin: 'National ID / NIN', drivers_licence: 'Driver’s licence' }[user.kyc.docType]], ['Submitted', new Date(user.kyc.submittedAt).toLocaleString('en-GB')], ['Status', ok ? 'Approved' : 'Pending review']].map(([k, v]) => <div key={k} className="rounded-xl bg-mist px-3 py-2.5"><div className="text-[11.5px] text-ink-4">{k}</div><div className="font-bold">{v || 'None'}</div></div>)}
          </div>
          {ok && <Link to="/dashboard/payouts" className="btn btn-md btn-dark mt-6 font-bold"><Wallet size={16} />Go to payouts</Link>}
        </div>
      </>
    )
  }
  return (
    <>
      <DashTitle title="Verification (KYC)" sub="Required before your first payout. Takes about 5 minutes." />
      {status === 'rejected' && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-700">Your last submission was rejected{user.kyc.note ? `: ${user.kyc.note}` : ''}. Please resubmit.</div>}
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <Panel title="1. Personal details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Legal full name" className="sm:col-span-2"><input name="legalName" required defaultValue={user ? `${user.firstName} ${user.lastName}` : ''} className="input" /></Field>
            <Field label="Date of birth"><input name="dob" type="date" required className="input" /></Field>
            <Field label="Nationality"><select name="nationality" className="input" defaultValue="Nigeria"><option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>South Africa</option><option>Other</option></select></Field>
            <Field label="Residential address" className="sm:col-span-2"><input name="address" required placeholder="Street, city, state" className="input" /></Field>
          </div>
        </Panel>
        <Panel title="2. Documents">
          <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]"><Segmented id="doc" size="sm" options={[['nin', 'NIN / ID'], ['passport', 'Passport'], ['drivers_licence', 'Driver’s licence']]} value={docType} onChange={setDocType} /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <FileDrop name="front" label={docType === 'passport' ? 'Photo page' : 'Front'} hint="JPG, PNG or PDF" />
            <FileDrop name="back" label="Back" hint="Optional for passport" />
            <FileDrop name="selfie" label="Selfie" hint="Face clearly visible" accept="image/*" capture="user" />
          </div>
          {err && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
          <button disabled={busy} className="btn btn-lg btn-primary mt-5 w-full font-bold">{busy ? 'Uploading' : 'Submit for review'}</button>
          <div className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-4"><ShieldCheck size={15} className="text-brand-500" />Files are stored privately and only used to verify your identity.</div>
        </Panel>
      </form>
    </>
  )
}

/* ---------- Affiliate ---------- */
export function DashAffiliate() {
  const { data } = useApi('/affiliate')
  const [copied, setCopied] = useState(false)
  const link = data?.link || ''
  return (
    <>
      <DashTitle title="Affiliate" sub="Share your link. Earn 10% on every challenge your referrals buy, for life." />
      <div className="card flex flex-col gap-4 bg-night p-5 text-white sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><div className="text-[13px] text-white/60">Your referral link</div><div className="num mt-1 break-all text-[15px]">{link || 'Loading'}</div></div>
        <div className="flex flex-wrap gap-2">
          <span className="chip bg-white/10 px-3 py-2 text-[13px]">Code: <b className="text-lime">{data?.code}</b></span>
          <button disabled={!link} onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1400) }} className="btn btn-md btn-lime font-bold">{copied ? <><Check size={16} />Copied</> : <><Copy size={16} />Copy link</>}</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(`Trade forex and crypto with Cera Funded, naira accounts up to ₦10M: ${link}`)}`} target="_blank" rel="noreferrer" className="btn btn-md border border-white/20 text-white">WhatsApp</a>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Sign ups', data?.signups ?? 0, ''], ['Sales', data?.sales?.length ?? 0, ''], ['Earned', data?.earned ?? 0, '₦'], ['Rate', 10, '']].map(([l, v, p]) => (
          <div key={l} className="card p-5"><div className="text-[13px] text-ink-3">{l}</div><Counter value={v} prefix={p} suffix={l === 'Rate' ? '%' : ''} className="mt-2 block text-[24px] font-black" /></div>
        ))}
      </div>
      <Panel title="Referred sales" className="mt-6" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[14px]">
            <thead><tr className="text-left text-[12.5px] text-ink-4">{['User', 'Plan', 'Date', 'Commission'].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{(data?.sales || []).map((r, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-5 py-3.5">{r.user}</td><td className="px-5 py-3.5 text-ink-3">{r.plan}</td><td className="px-5 py-3.5 text-ink-3">{new Date(r.date).toLocaleDateString('en-GB')}</td>
                <td className="num px-5 py-3.5 font-bold text-brand-600">{naira(r.commission)}</td>
              </tr>
            ))}</tbody>
          </table>
          {data && !data.sales.length && <div className="px-5 py-12 text-center text-[14px] text-ink-4">No sales yet. Share your link and every challenge your referrals buy shows here.</div>}
        </div>
      </Panel>
    </>
  )
}

/* ---------- Notifications ---------- */
const NICON = { payout: Wallet, phase: Award, risk: AlertTriangle, kyc: ShieldCheck, system: Settings2, account: Bell }
const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
export function Notifications() {
  const { data, reload } = useApi('/notifications', { poll: 15000 })
  const [filter, setFilter] = useState('all')
  const list = data?.notifications || []
  const shown = filter === 'all' ? list : list.filter((n) => !n.read)
  const markAll = async () => { await post('/notifications/read'); reload() }
  const markOne = async (n) => { if (!n.read) { await post('/notifications/read', { id: n._id }); reload() } }
  return (
    <>
      <DashTitle title="Notifications" action={<button onClick={markAll} className="btn btn-sm btn-ghost"><Check size={15} />Mark all read</button>} />
      <Segmented id="nf" size="sm" options={[['all', 'All'], ['unread', `Unread (${list.filter((n) => !n.read).length})`]]} value={filter} onChange={setFilter} />
      <div className="card mt-5 divide-y divide-line">
        {!data && <Spinner />}
        {shown.map((n) => {
          const I = NICON[n.type] || Bell
          return (
            <button key={n._id} onClick={() => markOne(n)} className="flex w-full gap-4 px-5 py-4 text-left transition hover:bg-mist/60">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${n.type === 'risk' ? 'bg-amber-50 text-amber-600' : 'bg-brand-50 text-brand-600'}`}><I size={18} /></span>
              <span className="flex-1">
                <span className="flex items-center gap-2 text-[14.5px] font-bold">{n.title}{!n.read && <span className="h-2 w-2 rounded-full bg-brand-500" />}</span>
                <span className="mt-0.5 block text-[13.5px] leading-relaxed text-ink-3">{n.body}</span>
              </span>
              <span className="shrink-0 text-[12px] text-ink-4">{ago(n.createdAt)}</span>
            </button>
          )
        })}
        {data && !shown.length && <div className="px-5 py-16 text-center text-ink-3">You’re all caught up.</div>}
      </div>
    </>
  )
}

/* ---------- Settings ---------- */
function Toggle({ on, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-brand-500' : 'bg-line'}`} aria-pressed={on}>
      <motion.span layout className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow" style={{ left: on ? 22 : 2 }} />
    </button>
  )
}

const BANKS = ['Access Bank', 'GTBank', 'Zenith Bank', 'UBA', 'First Bank', 'Fidelity Bank', 'Stanbic IBTC', 'Sterling Bank', 'Wema Bank', 'Kuda', 'OPay', 'Moniepoint', 'PalmPay']

export function PayoutMethods({ compact = false }) {
  const { user, setUser } = useAuth()
  const [adding, setAdding] = useState(false)
  const [type, setType] = useState('bank')
  const [err, setErr] = useState('')
  const methods = user?.payoutMethods || []
  const add = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setErr('')
    try {
      const r = await post('/me/payout-methods', type === 'bank' ? { type, bankName: f.bankName, accountName: f.accountName, accountNumber: f.accountNumber } : { type, network: f.network, address: f.address })
      setUser({ ...user, payoutMethods: r.methods }); setAdding(false)
    } catch (x) { setErr(errText(x)) }
  }
  const makeDefault = async (id) => { const r = await post(`/me/payout-methods/${id}/default`); setUser({ ...user, payoutMethods: r.methods }) }
  const remove = async (id) => { const r = await del(`/me/payout-methods/${id}`); setUser({ ...user, payoutMethods: r.methods }) }
  return (
    <div className="space-y-3">
      {methods.map((m) => (
        <div key={m._id} className="flex items-center gap-3 rounded-xl border border-line p-4">
          {m.type === 'bank' ? <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F37021]/10 text-[#F37021]"><Landmark size={18} /></span> : <Coin sym="usdt" size={40} />}
          <div className="min-w-0 flex-1"><div className="font-bold">{m.type === 'bank' ? m.bankName : `USDT · ${m.network}`}</div><div className="num truncate text-[13px] text-ink-3">{m.type === 'bank' ? `•••• ${m.accountNumberLast4} · ${m.accountName}` : m.address}</div></div>
          {m.isDefault ? <Pill>Default</Pill> : <button type="button" onClick={() => makeDefault(m._id)} className="text-[13px] font-bold text-brand-600">Make default</button>}
          {!compact && <button type="button" onClick={() => remove(m._id)} className="grid h-8 w-8 place-items-center rounded-lg text-ink-4 hover:bg-red-50 hover:text-red-600" aria-label="Remove"><Trash2 size={15} /></button>}
        </div>
      ))}
      {adding ? (
        <form onSubmit={add} className="space-y-3 rounded-xl border border-line p-4">
          <Segmented id={`pm-${compact}`} size="sm" options={[['bank', 'Nigerian bank'], ['usdt', 'USDT']]} value={type} onChange={setType} />
          {type === 'bank' ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <select name="bankName" className="input h-10" required>{BANKS.map((b) => <option key={b}>{b}</option>)}</select>
              <input name="accountNumber" required inputMode="numeric" maxLength={10} placeholder="10 digit NUBAN" className="input h-10" />
              <input name="accountName" required placeholder="Account name" className="input h-10" />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
              <select name="network" className="input h-10"><option>TRC20</option><option>ERC20</option><option>SOL</option></select>
              <input name="address" required placeholder="Wallet address" className="input h-10" />
            </div>
          )}
          {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
          <div className="flex gap-2"><button className="btn btn-sm btn-dark font-bold">Save method</button><button type="button" onClick={() => setAdding(false)} className="btn btn-sm btn-ghost">Cancel</button></div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="btn btn-md btn-ghost w-full border-dashed">+ Add payout method</button>
      )}
    </div>
  )
}

export function SettingsPage() {
  const { user, setUser } = useAuth()
  const [tab, setTab] = useState('profile')
  const [msg, setMsg] = useState(null)
  const flash = (text, ok = true) => { setMsg({ text, ok }); setTimeout(() => setMsg(null), 2500) }
  const run = async (fn, ok) => { try { await fn(); flash(ok) } catch (x) { flash(errText(x), false) } }
  if (!user) return <Spinner />
  const alerts = user.settings?.alerts || {}
  const saveProfile = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); run(async () => { const a = await patch('/me', { firstName: f.firstName, lastName: f.lastName, phone: f.phone || undefined, country: f.country }); const b = await patch('/me/settings', { displayName: f.displayName || undefined }); setUser({ ...a.user, ...b.user }) }, 'Profile saved') }
  const savePassword = (e) => { e.preventDefault(); const form = e.currentTarget; const f = Object.fromEntries(new FormData(form)); if (f.next !== f.confirm) return flash('New passwords do not match', false); run(async () => { await post('/me/password', { current: f.current, next: f.next }); form.reset() }, 'Password changed') }
  const setAlert = (k, v) => run(async () => { const r = await patch('/me/settings', { alerts: { [k]: v } }); setUser(r.user) }, 'Saved')
  const setBoard = (v) => run(async () => { const r = await patch('/me/settings', { showOnLeaderboard: v }); setUser(r.user) }, 'Saved')
  return (
    <>
      <DashTitle title="Profile & settings" />
      <div className="flex flex-wrap items-center gap-3">
        <div className="overflow-x-auto pb-1"><Segmented id="st" size="sm" options={[['profile', 'Profile'], ['security', 'Security'], ['payout', 'Payout methods'], ['alerts', 'Notifications']]} value={tab} onChange={setTab} /></div>
        <AnimatePresence>{msg && <motion.span initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={`flex items-center gap-1 text-[13.5px] font-bold ${msg.ok ? 'text-brand-600' : 'text-red-600'}`}>{msg.ok && <Check size={15} />}{msg.text}</motion.span>}</AnimatePresence>
      </div>
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card mt-5 p-5 sm:p-6">
        {tab === 'profile' && (
          <form onSubmit={saveProfile} className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <div className="flex min-w-0 items-center gap-4 sm:col-span-2">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-xl font-black text-white">{user.firstName[0]}{user.lastName[0]}</span>
              <div className="min-w-0"><div className="truncate font-bold">{user.email}</div><div className="text-[13px] text-ink-4">Member since {new Date(user.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div></div>
            </div>
            <Field label="First name"><input name="firstName" className="input" defaultValue={user.firstName} /></Field>
            <Field label="Last name"><input name="lastName" className="input" defaultValue={user.lastName} /></Field>
            <Field label="Phone"><input name="phone" className="input" defaultValue={user.phone || ''} placeholder="+234" /></Field>
            <Field label="Country"><select name="country" className="input" defaultValue={user.country}><option value="NG">Nigeria</option><option value="GH">Ghana</option><option value="KE">Kenya</option><option value="ZA">South Africa</option><option value="GB">United Kingdom</option><option value="US">United States</option></select></Field>
            <Field label="Display name on leaderboard" hint="Shown publicly, e.g. Ada O."><input name="displayName" className="input" defaultValue={user.displayName || ''} placeholder={`${user.firstName} ${user.lastName[0]}.`} /></Field>
            <div className="flex items-end justify-end sm:col-span-2"><button className="btn btn-md btn-primary font-bold">Save changes</button></div>
          </form>
        )}
        {tab === 'security' && (
          <form onSubmit={savePassword} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Current password"><input name="current" type="password" required className="input" autoComplete="current-password" /></Field>
              <Field label="New password"><input name="next" type="password" required minLength={8} className="input" autoComplete="new-password" /></Field>
              <Field label="Confirm"><input name="confirm" type="password" required minLength={8} className="input" autoComplete="new-password" /></Field>
            </div>
            <div className="flex justify-end"><button className="btn btn-md btn-primary font-bold">Change password</button></div>
          </form>
        )}
        {tab === 'payout' && <PayoutMethods />}
        {tab === 'alerts' && (
          <div className="divide-y divide-line">
            {[['risk', 'Risk alerts', 'When you get close to your drawdown floor, or it is hit'], ['phase', 'Phase results', 'When you pass a phase or get funded'], ['payout', 'Payout updates', 'Requests, approvals and transfers'], ['news', 'Product news', 'New plans, promotions and competitions']].map(([k, t, d]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-4"><div><div className="font-bold">{t}</div><div className="text-[13px] text-ink-3">{d}</div></div><Toggle on={alerts[k] !== false && (k !== 'news' || alerts.news)} onChange={(v) => setAlert(k, v)} /></div>
            ))}
            <div className="flex items-center justify-between gap-4 py-4"><div><div className="font-bold">Show me on the leaderboard</div><div className="text-[13px] text-ink-3">Uses your display name and country flag</div></div><Toggle on={user.settings?.showOnLeaderboard !== false} onChange={setBoard} /></div>
          </div>
        )}
      </motion.div>
    </>
  )
}
