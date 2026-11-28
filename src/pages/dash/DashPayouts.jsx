import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, X, Landmark, Clock3, Award, ShieldCheck, CalendarCheck, Scale, BadgeCheck, Download, Layers, Coins, PlusCircle } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { PlatformIcon } from './Overview'
import { PayoutMethods } from './DashPages'
import { Pill } from '../../components/ui'
import { Coin } from '../../components/Icons'
import { Counter } from '../../components/motion'
import { useApi, useAuth } from '../../lib/auth'
import { post } from '../../lib/api'
import { fmtSize, naira } from '../../data/plans'

function useCountdown(target) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const d = Math.max(0, (target || 0) - now)
  return { d: Math.floor(d / 864e5), h: Math.floor((d / 36e5) % 24), m: Math.floor((d / 6e4) % 60), s: Math.floor((d / 1e3) % 60), open: d === 0 }
}

const STEPS = ['Requested', 'Risk review', 'Approved', 'Sent']
const STEP_AT = { review: 1, approved: 2, paid: 4, rejected: 1 }
const ICONS = { kyc: ShieldCheck, window: CalendarCheck, consistency: Scale, profit: Scale, status: BadgeCheck, flat: Layers, single: Clock3, min: Coins }

function Tracker({ at = 1, rejected }) {
  return (
    <div className="flex items-center">
      {STEPS.map((s, i) => (
        <div key={s} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1.5">
            <span className={`grid h-8 w-8 place-items-center rounded-full text-[12px] font-bold ${rejected && i === at ? 'bg-red-500 text-white' : i < at ? 'bg-brand-500 text-white' : i === at ? 'bg-amber-400 text-ink ring-4 ring-amber-400/25' : 'bg-mist text-ink-4'}`}>
              {rejected && i === at ? <X size={15} /> : i < at ? <Check size={15} strokeWidth={3} /> : i + 1}
            </span>
            <span className={`whitespace-nowrap text-[11.5px] ${i <= at ? 'font-bold text-ink' : 'text-ink-4'}`}>{rejected && i === at ? 'Rejected' : s}</span>
          </div>
          {i < STEPS.length - 1 && <div className="mx-2 mb-5 h-[3px] flex-1 overflow-hidden rounded-full bg-mist"><motion.div className="h-full bg-brand-500" initial={{ width: 0 }} animate={{ width: i < at ? '100%' : '0%' }} transition={{ delay: 0.15 + i * 0.12, duration: 0.5 }} /></div>}
        </div>
      ))}
    </div>
  )
}

export default function DashPayouts() {
  const { user } = useAuth()
  const { data: elig, reload: reloadElig } = useApi('/payouts/eligibility', { poll: 20000 })
  const { data: hist, reload: reloadHist } = useApi('/payouts', { poll: 20000 })
  const accounts = elig?.accounts || []
  const [code, setCode] = useState('')
  const a = accounts.find((x) => x.code === code) || accounts[0]
  const methods = user?.payoutMethods || []
  const [methodId, setMethodId] = useState('')
  const method = methods.find((m) => m._id === methodId) || methods.find((m) => m.isDefault) || methods[0]
  const [amount, setAmount] = useState('')
  const [done, setDone] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const cd = useCountdown(a ? new Date(a.opensAt).getTime() : 0)
  const share = a?.share || 0
  const amt = Math.min(+amount || 0, share)
  const payouts = hist?.payouts || []
  const live = payouts.find((p) => ['review', 'approved'].includes(p.status))
  const paidTotal = payouts.filter((p) => ['approved', 'paid'].includes(p.status)).reduce((s, p) => s + p.amount, 0)
  const blocked = !a ? 'No funded account yet' : !a.eligible ? a.checks.find((c) => !c.ok)?.note : !method ? 'Add a payout method' : amt < 5000 ? 'Minimum payout is ₦5,000' : null

  const submit = async (e) => {
    e.preventDefault()
    if (blocked) return
    setBusy(true); setErr('')
    try { const r = await post('/payouts', { account: a.code, amount: Math.floor(amt), methodId: method._id }); setDone(r.payout); reloadElig(); reloadHist() } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  if (elig && !accounts.length) {
    return (
      <>
        <DashTitle title="Payouts" sub="Withdraw your profit share. Every request is reviewed in under 24 hours." />
        <div className="card flex flex-col items-center gap-3 p-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600"><Award size={28} /></span>
          <div className="text-[20px] font-black">Payouts unlock when you are funded</div>
          <p className="max-w-md text-[14px] text-ink-3">Pass your challenge (or buy an Instant account) and your profit share becomes withdrawable here, paid to your Nigerian bank or in USDT.</p>
          <div className="mt-2 flex gap-2"><Link to="/dashboard/accounts" className="btn btn-md btn-ghost">My accounts</Link><Link to="/dashboard/new-challenge" className="btn btn-md btn-dark font-bold"><PlusCircle size={16} />Buy challenge</Link></div>
        </div>
        {payouts.length > 0 && <History payouts={payouts} />}
      </>
    )
  }

  return (
    <>
      <DashTitle title="Payouts" sub="Withdraw your profit share. Every request is reviewed in under 24 hours." action={<Link to="/dashboard/certificates" className="btn btn-md btn-ghost"><Award size={16} />Certificates</Link>} />

      <section className="relative overflow-hidden rounded-[28px] bg-night p-6 text-white sm:p-8">
        <div className="night-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_85%_10%,#000,transparent_70%)]" />
        <div className="absolute -right-20 -top-28 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <div className="flex flex-wrap gap-2">
              {accounts.map((f) => (
                <button key={f.code} onClick={() => setCode(f.code)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition ${a?.code === f.code ? 'border-lime/50 bg-lime/10 text-lime' : 'border-white/15 text-white/60'}`}>
                  <PlatformIcon name={f.platform} size={12} />{f.code} · {fmtSize(f.size)}
                </button>
              ))}
            </div>
            <div className="mt-6 text-[13px] text-white/50">Available to withdraw ({Math.round((a?.split || 0) * 100)}% split)</div>
            <Counter value={share} prefix="₦" className="mt-1 block text-[44px] font-black tracking-[-0.04em] sm:text-[56px]" />
            <div className="mt-4 max-w-md">
              <div className="flex h-3 overflow-hidden rounded-full bg-white/10"><motion.div className="bg-lime" initial={{ width: 0 }} animate={{ width: `${(a?.split || 0) * 100}%` }} transition={{ duration: 1.1 }} /></div>
              <div className="mt-2 flex justify-between text-[12px] text-white/50"><span>You {naira(share)}</span><span>Gross profit {naira(a?.gross || 0)}</span></div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-2xl bg-white/[.05] p-4">
              <div className="flex items-center gap-2 text-[12px] text-white/50"><Clock3 size={14} />{cd.open ? 'Payout window is open' : 'Next payout window'}</div>
              <div className="mt-2 flex gap-3">
                {[[cd.d, 'days'], [cd.h, 'hrs'], [cd.m, 'min'], [cd.s, 'sec']].map(([v, l]) => (
                  <div key={l} className="flex-1 rounded-xl bg-night/60 py-2 text-center"><div className={`num text-[24px] font-black ${cd.open ? 'text-lime' : ''}`}>{String(v).padStart(2, '0')}</div><div className="text-[10.5px] uppercase tracking-wider text-white/40">{l}</div></div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-white/[.05] p-4"><div className="text-[12px] text-white/50">Total paid</div><div className="num mt-1 text-[20px] font-black text-lime">{naira(paidTotal)}</div></div>
            <div className="rounded-2xl bg-white/[.05] p-4"><div className="text-[12px] text-white/50">Requests</div><div className="num mt-1 text-[20px] font-black">{payouts.length}</div></div>
          </div>
        </div>
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Panel title="Request payout">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.div key="ok" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 py-2">
                <div className="flex items-center gap-4">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} className="grid h-14 w-14 place-items-center rounded-full bg-brand-500 text-white shadow-glow"><Check size={26} strokeWidth={3} /></motion.span>
                  <div><div className="text-[20px] font-black">{naira(done.amount)} requested</div><div className="text-[13.5px] text-ink-3">Ticket {done.reference}</div></div>
                </div>
                <Tracker at={1} />
                <p className="text-[13.5px] text-ink-3">We are checking your trades for fair play. You will get a notification and a payout certificate the moment it is approved.</p>
                <button onClick={() => setDone(null)} className="btn btn-md btn-ghost">Done</button>
              </motion.div>
            ) : (
              <motion.form key="f" exit={{ opacity: 0 }} onSubmit={submit} className="space-y-5">
                <div>
                  <div className="mb-1.5 flex justify-between text-[13px]"><span className="font-bold">Amount</span><button type="button" onClick={() => setAmount(String(share))} className="font-bold text-brand-600">Max {naira(share)}</button></div>
                  <div className="flex h-14 items-center rounded-2xl border border-line bg-white px-4 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
                    <span className="text-[22px] font-black text-ink-4">₦</span>
                    <input inputMode="numeric" value={amount ? Number(amount).toLocaleString('en-NG') : ''} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} className="num ml-1 min-w-0 flex-1 bg-transparent text-[24px] font-black focus:outline-none" />
                  </div>
                  <input type="range" min="0" max={share || 0} step="1000" value={amt} onChange={(e) => setAmount(e.target.value)} disabled={!share} className="mt-3 w-full accent-[#0FB863]" aria-label="Amount" />
                </div>
                <div>
                  <div className="mb-1.5 text-[13px] font-bold">Send to</div>
                  {methods.length ? (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {methods.map((m) => (
                        <button type="button" key={m._id} onClick={() => setMethodId(m._id)} className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${method?._id === m._id ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                          {m.type === 'bank' ? <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F37021]/10 text-[#F37021]"><Landmark size={18} /></span> : <Coin sym="usdt" size={40} />}
                          <span className="min-w-0 flex-1"><span className="block text-[14px] font-bold">{m.type === 'bank' ? `${m.bankName} ••${m.accountNumberLast4}` : `USDT · ${m.network}`}</span><span className="block truncate text-[12px] text-ink-4">{m.type === 'bank' ? m.accountName : m.address}</span></span>
                          {method?._id === m._id && <Check size={18} className="text-brand-600" />}
                        </button>
                      ))}
                    </div>
                  ) : <PayoutMethods compact />}
                </div>
                {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
                <button disabled={!!blocked || busy} className="btn btn-lg btn-primary w-full font-bold">{busy ? 'Sending' : blocked || `Request ${naira(amt)}`}</button>
              </motion.form>
            )}
          </AnimatePresence>
        </Panel>

        <div className="space-y-5">
          <Panel title="Eligibility" action={a?.eligible ? <Pill tone="green"><Check size={12} />Ready</Pill> : <Pill tone="amber">Not yet</Pill>}>
            <div className="space-y-2">
              {(a?.checks || []).map((c, i) => {
                const I = ICONS[c.k] || Check
                return (
                  <motion.div key={c.k} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-3 rounded-xl bg-mist px-3.5 py-2.5">
                    <span className={`grid h-8 w-8 place-items-center rounded-lg bg-white shadow-card ${c.ok ? 'text-brand-600' : 'text-amber-600'}`}><I size={16} /></span>
                    <span className="flex-1"><span className="block text-[13.5px] font-bold">{c.label}</span><span className="block text-[12px] text-ink-4">{c.note}</span></span>
                    <span className={`grid h-6 w-6 place-items-center rounded-full ${c.ok ? 'bg-brand-500 text-white' : 'bg-amber-100 text-amber-700'}`}>{c.ok ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}</span>
                  </motion.div>
                )
              })}
              {a?.checks?.some((c) => c.k === 'kyc' && !c.ok) && <Link to="/dashboard/kyc" className="btn btn-sm btn-dark mt-2 w-full font-bold">Complete verification</Link>}
            </div>
          </Panel>
          {live && (
            <Panel title="In progress">
              <div className="mb-4 flex items-center justify-between text-[14px]"><span className="font-bold">{live.reference} · {naira(live.amount)}</span><span className="text-[12px] text-ink-4">{new Date(live.createdAt).toLocaleString('en-GB')}</span></div>
              <Tracker at={STEP_AT[live.status]} />
            </Panel>
          )}
        </div>
      </div>
      <History payouts={payouts} />
    </>
  )
}

function History({ payouts }) {
  const tone = { paid: 'green', approved: 'green', review: 'amber', rejected: 'red' }
  const label = { paid: 'Paid', approved: 'Approved', review: 'In review', rejected: 'Rejected' }
  return (
    <Panel title="History" className="mt-5" pad={false}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-[14px]">
          <thead><tr className="text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-4">{['Payout', 'Date', 'Method', 'Amount', 'Status', ''].map((h) => <th key={h} className="whitespace-nowrap px-5 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {payouts.map((w) => (
              <tr key={w._id} className="border-t border-line hover:bg-mist/60">
                <td className="num whitespace-nowrap px-5 py-3.5 font-bold">{w.reference}</td>
                <td className="whitespace-nowrap px-5 py-3.5 text-ink-3">{new Date(w.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td className="whitespace-nowrap px-5 py-3.5"><span className="flex items-center gap-2">{w.method?.type === 'usdt' ? <><Coin sym="usdt" size={18} />USDT {w.method.network}</> : <><Landmark size={16} className="text-[#F37021]" />{w.method?.bankName} ••{w.method?.accountNumberLast4}</>}</span></td>
                <td className="num whitespace-nowrap px-5 py-3.5 font-black">{naira(w.amount)}</td>
                <td className="whitespace-nowrap px-5 py-3.5"><Pill tone={tone[w.status]}>{label[w.status]}</Pill></td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right">{w.certificate ? <Link to="/dashboard/certificates" className="inline-flex items-center gap-1 text-[13px] font-bold text-brand-600"><Download size={14} />Certificate</Link> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!payouts.length && <div className="px-5 py-12 text-center text-[14px] text-ink-4">No payout requests yet.</div>}
      </div>
    </Panel>
  )
}
