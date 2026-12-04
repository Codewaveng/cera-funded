import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Lock, ArrowRight, ArrowLeft, PartyPopper, Tag, Loader2, Copy } from 'lucide-react'
import QRCode from 'qrcode'
import { DashTitle, Panel } from './DashLayout'
import { Segmented } from '../../components/PlanPicker'
import { Field } from '../../components/ui'
import { MARKET_PLANS, MARKET_INFO, SIZES, TEST_SIZE, priceOf, fmtSize, fmtMoney } from '../../data/plans'
import { Coin, Pair } from '../../components/Icons'
import { get, post } from '../../lib/api'
import { useAuth, useApi } from '../../lib/auth'

const PLAN_ORDER = ['two-step', 'one-step', 'instant']

function Steps({ step }) {
  return (
    <ol className="mb-6 flex items-center gap-3 text-[13.5px]">
      {['Configure', 'Checkout', 'Done'].map((s, i) => (
        <li key={s} className="flex items-center gap-3">
          <span className={`flex items-center gap-2 font-medium ${i <= step ? 'text-ink' : 'text-ink-4'}`}>
            <span className={`grid h-7 w-7 place-items-center rounded-full text-[12px] font-semibold transition ${i < step ? 'bg-brand-500 text-white' : i === step ? 'bg-ink text-white' : 'bg-white ring-1 ring-line'}`}>{i < step ? <Check size={14} /> : i + 1}</span>
            <span className="hidden sm:inline">{s}</span>
          </span>
          {i < 2 && <span className={`h-px w-8 sm:w-16 ${i < step ? 'bg-brand-500' : 'bg-line'}`} />}
        </li>
      ))}
    </ol>
  )
}

// On-site crypto payment: PayKassa's deposit address for this order, the exact USDT amount, and a QR code.
function CopyRow({ label, value, display, big }) {
  const [done, setDone] = useState(false)
  return (
    <div className="rounded-xl bg-mist px-4 py-3">
      <div className="text-[11.5px] font-medium text-ink-4">{label}</div>
      <div className="mt-1 flex items-center gap-2">
        <div className={`min-w-0 flex-1 break-all font-mono ${big ? 'text-[20px] font-bold' : 'text-[13.5px]'}`}>{display || value}</div>
        <button type="button" onClick={() => navigator.clipboard?.writeText(String(value)).then(() => { setDone(true); setTimeout(() => setDone(false), 1500) })} className="btn btn-sm btn-ghost shrink-0">{done ? <><Check size={14} />Copied</> : <><Copy size={14} />Copy</>}</button>
      </div>
    </div>
  )
}
function PayScreen({ info, orderRef, onCancel }) {
  const [qr, setQr] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { QRCode.toDataURL(info.address, { margin: 1, width: 220 }).then(setQr).catch(() => setQr('')) }, [info.address])
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const left = info.expiresAt ? Math.max(0, new Date(info.expiresAt) - now) : null
  const mm = left != null ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : null
  const amount = Number(info.amount).toFixed(2)
  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_280px]">
      <div className="card space-y-4 p-6">
        <div className="flex items-center justify-between gap-3">
          <div><div className="text-[12.5px] font-bold uppercase tracking-wider text-brand-600">Send exactly</div><div className="text-[13px] text-ink-3">USDT on <b className="text-ink">{info.network}</b> only</div></div>
          {mm && <div className="rounded-full bg-mist px-3 py-1 text-[13px] font-semibold"><span className="num">{mm}</span> left</div>}
        </div>
        <CopyRow label={`Amount (USDT)`} value={amount} big />
        <CopyRow label={`${info.network} deposit address`} value={info.address} />
        {info.tag && <><CopyRow label={`${info.tagName || 'Comment / memo'} (required)`} value={info.tag} />
          <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">You must add this {info.tagName?.toLowerCase() || 'comment'} when you send, or the payment can't be matched to your order.</div></>}
        <ul className="space-y-1.5 text-[13px] text-ink-3">
          <li>• Send <b>USDT</b> only, on the <b>{info.label}</b> network. Other coins or networks are lost.</li>
          <li>• Send at least <b>{amount} USDT</b>. If your exchange takes a withdrawal fee, add it on top.</li>
          <li>• Your challenge is created automatically once the payment confirms, usually in 1 to 10 minutes. You can leave this page; it stays saved.</li>
        </ul>
        {info.received > 0 && info.received + 0.01 < info.amount && <div className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">We received {Number(info.received).toFixed(2)} USDT so far. Send the remaining {(info.amount - info.received).toFixed(2)} USDT to the same address.</div>}
        {info.testUrl && <a href={info.testUrl} target="_blank" rel="noreferrer" className="block text-[12.5px] text-brand-600 underline">PayKassa test mode: simulate the payment</a>}
        <div className="flex items-center justify-between border-t border-line pt-4 text-[12.5px] text-ink-4"><span>Order <span className="num">{orderRef}</span></span><button onClick={onCancel} className="hover:text-ink">Cancel</button></div>
      </div>
      <div className="card flex flex-col items-center p-6 text-center">
        {qr ? <img src={qr} alt={`QR code for the ${info.network} address`} className="h-[220px] w-[220px] rounded-xl" /> : <div className="grid h-[220px] w-[220px] place-items-center rounded-xl bg-mist"><Loader2 className="animate-spin" /></div>}
        <div className="mt-3 text-[13px] text-ink-3">Scan with your wallet app</div>
        <div className="mt-5 flex items-center gap-2 text-[13.5px] font-medium"><Loader2 size={15} className="animate-spin text-brand-600" />Waiting for payment…</div>
      </div>
    </div>
  )
}

// Naira: bank transfer to a one-off account number made for this order by ALATPay (Wema Bank). No popup.
function BankScreen({ info, orderRef, note, onSent, onCancel }) {
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const left = info.expiresAt ? Math.max(0, new Date(info.expiresAt) - now) : null
  const hh = left != null ? `${Math.floor(left / 3600000)}h ${String(Math.floor(left / 60000) % 60).padStart(2, '0')}m` : null
  const expired = left === 0
  return (
    <div className="card mx-auto max-w-xl space-y-4 p-6">
      <div className="flex items-center justify-between gap-3">
        <div><div className="text-[12.5px] font-bold uppercase tracking-wider text-brand-600">Pay by bank transfer</div><div className="text-[13px] text-ink-3">From any Nigerian bank app, USSD or POS</div></div>
        {hh && !expired && <div className="rounded-full bg-mist px-3 py-1 text-[13px] font-semibold"><span className="num">{hh}</span> left</div>}
      </div>
      <CopyRow label="Amount (send exactly)" value={String(info.amount)} display={fmtMoney(info.amount)} big />
      <CopyRow label="Account number" value={info.accountNumber} big />
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-mist px-4 py-3"><div className="text-[12px] text-ink-4">Bank</div><div className="font-semibold">{info.bankName}</div></div>
        <div className="rounded-xl bg-mist px-4 py-3"><div className="text-[12px] text-ink-4">Account name</div><div className="font-semibold">{info.accountName || 'Shown in your bank app'}</div></div>
      </div>
      <ul className="space-y-1.5 text-[13px] text-ink-3">
        <li>• This account number is for <b>this order only</b>. Send <b>exactly {fmtMoney(info.amount)}</b> in one transfer.</li>
        <li>• Your challenge is created automatically once the money lands, usually within a few minutes. You can leave this page; it stays saved.</li>
        <li>• The account expires in 24 hours. Don't reuse it for another order.</li>
      </ul>
      {expired && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">This account number has expired. Don't send money to it. Start a new order.</div>}
      {note && <div className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">{note}</div>}
      <div className="flex items-center gap-2 text-[13.5px] font-medium"><Loader2 size={15} className="animate-spin text-brand-600" />Waiting for your transfer…</div>
      {!expired && <button disabled={busy} onClick={async () => { setBusy(true); try { await onSent() } finally { setBusy(false) } }} className="btn btn-md btn-primary w-full font-bold">{busy ? 'Checking…' : "I've sent the money"}</button>}
      <div className="flex items-center justify-between border-t border-line pt-4 text-[12.5px] text-ink-4"><span>Order <span className="num">{orderRef}</span></span><button onClick={onCancel} className="hover:text-ink">Cancel</button></div>
    </div>
  )
}

export default function NewChallenge() {
  const [params] = useSearchParams()
  const { user } = useAuth()
  const market = 'forex' // every new challenge runs on MetaTrader 5
  const PLANS = MARKET_PLANS[market]
  const PLATFORMS = MARKET_INFO[market].platforms
  const [plan, setPlan] = useState(PLANS[params.get('plan')] ? params.get('plan') : 'two-step')
  const [size, setSize] = useState(SIZES.includes(+params.get('size')) || +params.get('size') === TEST_SIZE ? +params.get('size') : 1000000)
  const platform = PLATFORMS[0] // MT5
  const [code, setCode] = useState('CERA20')
  const [applied, setApplied] = useState(true)
  const [step, setStep] = useState(0)
  const [paying, setPaying] = useState(false)
  const [payErr, setPayErr] = useState('')
  const [created, setCreated] = useState(null)
  const isAdmin = user?.role === 'admin'
  // Forex sizes need a free Exness demo; sizes at 0 are sold out. Refreshes every 30 s.
  const { data: av } = useApi('/plans/availability', { poll: 30000 })
  const free = !!av?.freeCheckout
  const soldOut = (s) => market === 'forex' && !!av && !(av.forex?.[s] > 0)
  const blocked = soldOut(size)
  const methods = av?.methods || []
  const [choice, setChoice] = useState(null) // 'naira' (ALATPay) or 'usdt' (PayKassa)
  const method = choice && methods.includes(choice) ? choice : methods[0] || null
  const crypto = !free && method === 'usdt'
  const nairaPay = !free && method === 'naira'
  const [coin, setCoin] = useState('usdt_trc20')
  const [bank, setBank] = useState(null) // bank transfer details for the order being paid
  // Crypto: the buyer pays to a PayKassa address shown right here (no redirect). The order is remembered in this
  // browser so a refresh comes back to the same payment screen; it confirms itself when PayKassa notifies us.
  const [waitRef, setWaitRef] = useState(() => { try { return sessionStorage.getItem('cera_pending_ref') } catch { return null } })
  const [payInfo, setPayInfo] = useState(null)
  const [waitNote, setWaitNote] = useState('')
  const forget = () => { try { sessionStorage.removeItem('cera_pending_ref') } catch {} setWaitRef(null); setPayInfo(null); setBank(null); setWaitNote('') }
  // "I've sent the money": ask the server to check with ALATPay right away
  const checkBank = async () => {
    try { const r = await post(`/checkout/${waitRef}/alatpay`); if (r.purchase?.status === 'paid') { forget(); setCreated(r.account); setStep(2) } else setWaitNote(r.note || '') }
    catch (e) { setWaitNote(e.message) }
  }
  useEffect(() => {
    if (!waitRef) return
    let stop = false
    const tick = async () => {
      if (stop) return
      try {
        const r = await get(`/checkout/${waitRef}`)
        if (r.purchase?.status === 'paid') { try { sessionStorage.removeItem('cera_pending_ref') } catch {} setCreated(r.account); setWaitRef(null); setPayInfo(null); setStep(2); return }
        if (r.purchase?.status === 'failed') { setWaitNote('This payment did not go through. Nothing was created; you can start a new order.'); return }
        if (r.pay) setPayInfo(r.pay)
        else if (r.purchase?.provider === 'alatpay' && r.bank) setBank(r.bank)
        else if (r.purchase?.provider !== 'paykassa') { forget(); return }
      } catch (e) { if (e.status === 404) { forget(); return } }
      setTimeout(tick, 8000)
    }
    tick()
    return () => { stop = true }
  }, [waitRef])
  const pay = async (test = false) => {
    setPaying(true); setPayErr('')
    try {
      const r = await post('/checkout', { market, model: plan, size, platform, promoCode: applied ? code : undefined, ...(test ? { test: true } : {}), ...(crypto ? { coin, pay: 'usdt' } : {}), ...(nairaPay ? { pay: 'naira' } : {}) })
      if (r.bank) { try { sessionStorage.setItem('cera_pending_ref', r.purchase.reference) } catch {} setBank(r.bank); setWaitRef(r.purchase.reference); scrollTo(0, 0); return }
      if (r.pay) { try { sessionStorage.setItem('cera_pending_ref', r.purchase.reference) } catch {} setPayInfo(r.pay); setWaitRef(r.purchase.reference); scrollTo(0, 0); return }
      const done = await post(`/checkout/${r.purchase.reference}/dev-confirm`)
      setCreated(done.account)
      setStep(2)
    } catch (e) { setPayErr(e.message) } finally { setPaying(false) }
  }
  const p = PLANS[plan]
  const price = priceOf(p, size)
  const rate = size !== TEST_SIZE && code.trim().toUpperCase() === 'CERA20' ? 0.2 : 0 // must match the server's PROMOS
  const discount = applied ? Math.round(price * rate) : 0
  const total = price - discount

  return (
    <>
      <DashTitle title="New challenge" sub="Configure your account, pay, and get your login in minutes." />
      <Steps step={waitRef ? 1 : step} />
      {waitRef && bank && !payInfo ? (
        <BankScreen info={bank} orderRef={waitRef} note={waitNote} onSent={checkBank} onCancel={() => { if (confirm('Leave this payment? If you already sent the money, stay: your challenge is created as soon as it lands.')) forget() }} />
      ) : waitRef && (waitNote || !payInfo ? (
        <div className="card mx-auto flex max-w-xl flex-col items-center p-10 text-center">
          {!waitNote && <Loader2 size={34} className="animate-spin text-brand-600" />}
          <h2 className="mt-5 text-xl font-semibold">{waitNote ? 'Payment update' : 'Loading your payment'}</h2>
          {waitNote && <p className="mt-2 text-[14.5px] text-ink-3">{waitNote}</p>}
          <div className="num mt-4 text-[12.5px] text-ink-4">Order {waitRef}</div>
          {waitNote && <button onClick={forget} className="btn btn-md btn-ghost mt-5">Start a new order</button>}
        </div>
      ) : <PayScreen info={payInfo} orderRef={waitRef} onCancel={() => { if (confirm('Leave this payment? If you already sent the crypto, stay: your challenge is created as soon as it confirms.')) forget() }} />)}
      {!waitRef && <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="cfg" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="space-y-6">
              <Panel title="1. Platform">
                <div className="flex items-center gap-3 rounded-2xl border border-brand-500 bg-brand-50 p-4 ring-4 ring-brand-500/10">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white"><img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-7 w-7" /></span>
                  <span><span className="block font-bold">MetaTrader 5</span><span className="block text-[12.5px] text-ink-3">{MARKET_INFO.forex.instruments} · {MARKET_INFO.forex.hours}</span></span>
                </div>
              </Panel>
              <Panel title="2. Challenge type">
                <div className="grid gap-3 sm:grid-cols-3">
                  {PLAN_ORDER.map((k) => (
                    <button key={k} onClick={() => setPlan(k)} className={`rounded-2xl border p-4 text-left transition ${plan === k ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                      <div className="flex items-center justify-between"><span className="font-semibold">{PLANS[k].name}</span>{plan === k && <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-500 text-white"><Check size={12} strokeWidth={3} /></span>}</div>
                      <div className="mt-1 text-[12.5px] leading-snug text-ink-3">{PLANS[k].tag}</div>
                    </button>
                  ))}
                </div>
              </Panel>
              <Panel title="3. Account size">
                <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                  {[TEST_SIZE, ...SIZES].map((s) => (
                    <button key={s} disabled={soldOut(s)} onClick={() => setSize(s)} className={`rounded-xl border py-3 text-center transition disabled:cursor-not-allowed disabled:opacity-45 ${s === size && !soldOut(s) ? 'border-brand-500 bg-brand-50 text-brand-700 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                      <div className="num font-semibold">{s === TEST_SIZE ? 'Test ₦100' : fmtSize(s)}</div>
                      <div className="num text-[12px] text-ink-4">{soldOut(s) ? 'Sold out' : free ? 'Free' : s === TEST_SIZE ? `${av?.forex?.[s] ?? ''} left` : fmtMoney(priceOf(p, s))}</div>
                    </button>
                  ))}
                </div>
                {blocked && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">{fmtSize(size)} forex accounts are sold out right now. Pick another size, or check back soon.</div>}
              </Panel>
            </motion.div>
          )}
          {step === 1 && (
            <motion.div key="pay" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="space-y-6">
              <Panel title="Billing details">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name"><input className="input" defaultValue={user ? `${user.firstName} ${user.lastName}` : ''} /></Field>
                  <Field label="Email"><input className="input" defaultValue={user?.email || ''} readOnly /></Field>
                  <Field label="Country"><select className="input"><option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>Other</option></select></Field>
                  <Field label="City"><input className="input" defaultValue="Lagos" /></Field>
                </div>
              </Panel>
              {!free && methods.length > 1 && (
                <Panel title="How do you want to pay?">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[['naira', 'Naira', 'Bank transfer from any Nigerian bank'], ['usdt', 'USDT', 'Crypto from any wallet or exchange']].map(([k, t, sub]) => (
                      <button key={k} onClick={() => setChoice(k)} className={`rounded-2xl border p-3.5 text-left transition ${method === k ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}><span className="block text-[14px] font-semibold">{t}</span><span className="block text-[12px] text-ink-4">{sub}</span></button>
                    ))}
                  </div>
                </Panel>
              )}
              {nairaPay ? (
                <Panel title="Pay in naira">
                  <div className="rounded-xl border border-dashed border-line bg-mist/60 p-4 text-[13.5px] leading-relaxed text-ink-3">
                    You get an account number for this order right here. Transfer <b className="text-ink">{fmtMoney(total)}</b> to it from any Nigerian bank and your challenge is created automatically once the money lands.
                  </div>
                </Panel>
              ) : crypto ? (
                <Panel title="Pay with USDT" action={<span className="text-[12.5px] text-ink-4">Choose a network</span>}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(av?.coins || []).map((c) => (
                      <button key={c.key} onClick={() => setCoin(c.key)} className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${coin === c.key ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                        <Coin sym="usdt" size={28} />
                        <span><span className="block text-[14px] font-semibold">USDT · {c.label}</span>{c.note && <span className="block text-[12px] text-ink-4">{c.note}</span>}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 rounded-xl border border-dashed border-line bg-mist/60 p-4 text-[13.5px] leading-relaxed text-ink-3">
                    You pay <b className="text-ink">${(Math.ceil((total / (av?.usdNgn || 1550)) * 100) / 100).toFixed(2)}</b> USDT ({fmtMoney(total)} at ₦{av?.usdNgn || 1550}/$). On the next screen you get a wallet address and QR code right here. Send the exact amount from any wallet or exchange, and your challenge is created automatically once it confirms, usually within a few minutes.
                  </div>
                </Panel>
              ) : (
                <Panel title="Payment">
                  <div className="rounded-xl border border-dashed border-line bg-mist/60 p-4 text-[13.5px] leading-relaxed text-ink-3">
                    {free ? <span className="font-semibold text-brand-600">Launch period: challenges are free, so nothing will be charged.</span> : 'Payments open soon. Please check back shortly.'}
                  </div>
                </Panel>
              )}
            </motion.div>
          )}
          {step === 2 && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="card flex flex-col items-center justify-center p-10 text-center xl:col-span-2">
              <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} className="grid h-16 w-16 place-items-center rounded-full bg-brand-500 text-white shadow-glow"><PartyPopper size={28} /></motion.div>
              <h2 className="mt-6 text-2xl font-semibold">You’re in. Good luck, trader.</h2>
              <p className="mt-2 max-w-md text-ink-3">{created ? <>Account <b className="text-ink">{created.code}</b> is {created.status === 'active' ? 'live. Open the terminal and start trading.' : 'created. Your MT5 login and password appear on the account page within a minute.'}</>
 : `Your ${p.name} ${fmtSize(size)} account on ${platform} is being created.`}</p>
              {created && <Link to={created.market === 'crypto' ? '/dashboard/terminal' : `/dashboard/accounts/${created.code}`} className="btn btn-md btn-dark mt-6 font-bold">{created.market === 'crypto' ? 'Open terminal' : 'View my MT5 login'}</Link>}
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/dashboard" className="btn btn-md btn-primary">Go to dashboard</Link>
                <Link to="/rules" className="btn btn-md btn-ghost">Review the rules</Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {step < 2 && (
          <div className="xl:sticky xl:top-24 xl:self-start">
            <div className="card overflow-hidden">
              <div className="bg-ink p-5 text-white">
                <div className="text-[13px] text-white/60">Order summary</div>
                <div className="mt-1 text-xl font-semibold">{p.name} · {fmtSize(size)}</div>
                <div className="text-[13px] text-white/60">{MARKET_INFO[market].title} · {platform}</div>
              </div>
              <div className="p-5">
                <dl className="space-y-2.5 text-[14px]">
                  {p.rules.slice(0, 5).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-ink-3">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
                </dl>
                <div className="mt-5 flex gap-2">
                  <div className="relative flex-1"><Tag size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-4" /><input value={code} onChange={(e) => setCode(e.target.value)} className="input h-10 pl-9 text-[14px]" placeholder="Promo code" /></div>
                  <button onClick={() => setApplied(code.trim().length > 0)} className="btn btn-sm btn-ghost h-10">Apply</button>
                </div>
                {applied && (rate ? <div className="mt-2 text-[12.5px] text-brand-600">Code applied: {rate * 100}% off</div> : <div className="mt-2 text-[12.5px] text-red-600">That code isn't valid.</div>)}
                <div className="mt-5 space-y-2 border-t border-line pt-4 text-[14px]">
                  <div className="flex justify-between"><span className="text-ink-3">Challenge fee</span><span className="num">{fmtMoney(price)}</span></div>
                  {applied && <div className="flex justify-between text-brand-600"><span>Discount</span><span className="num">({fmtMoney(discount)})</span></div>}
                  <div className="flex justify-between pt-2 text-[17px] font-semibold"><span>Total</span><span className="num">{free ? <><s className="mr-2 text-[14px] font-normal text-ink-4">{fmtMoney(total)}</s>₦0</> : fmtMoney(total)}</span></div>
                  {free && <div className="text-[12.5px] text-brand-600">Free during our launch. No card needed.</div>}
                </div>
                {step === 0 ? (
                  <button disabled={blocked} onClick={() => setStep(1)} className="btn btn-lg btn-primary mt-5 w-full disabled:opacity-50">{blocked ? 'Sold out' : <>Continue to checkout <ArrowRight size={18} /></>}</button>
                ) : (
                  <>
                    <label className="mt-5 flex items-start gap-2 text-[12.5px] text-ink-3"><input type="checkbox" defaultChecked className="mt-0.5 accent-brand-500" />I agree to the Terms and Refund Policy and understand all accounts are simulated.</label>
                    {payErr && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{payErr}</div>}
                    <button disabled={paying || blocked || (!free && !method)} onClick={() => pay(false)} className="btn btn-lg btn-primary mt-4 w-full"><Lock size={16} />{paying ? 'Processing' : blocked ? 'Sold out' : free ? 'Get my challenge free' : crypto ? `Pay ${(Math.ceil((total / (av?.usdNgn || 1550)) * 100) / 100).toFixed(2)} USDT` : `Pay ${fmtMoney(total)}`}</button>
                    {isAdmin && !free && (
                      <button disabled={paying} onClick={() => pay(true)} className="btn btn-md btn-ghost mt-2 w-full border border-dashed border-amber-400 text-amber-700">
                        {paying ? 'Processing' : 'Admin test purchase · no payment'}
                      </button>
                    )}
                    <button onClick={() => setStep(0)} className="btn btn-sm mt-2 w-full text-ink-3 hover:text-ink"><ArrowLeft size={15} />Back</button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>}
    </>
  )
}
