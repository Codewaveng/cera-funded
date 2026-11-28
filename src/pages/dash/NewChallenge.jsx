import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, CreditCard, Landmark, Bitcoin, Lock, ArrowRight, ArrowLeft, PartyPopper, Tag } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { Segmented } from '../../components/PlanPicker'
import { Field } from '../../components/ui'
import { MARKET_PLANS, MARKET_INFO, SIZES, fmtSize, fmtMoney } from '../../data/plans'
import { Coin, Pair } from '../../components/Icons'
import { PlatformIcon } from './Overview'
import { post } from '../../lib/api'
import { useAuth, useApi } from '../../lib/auth'

const PLAN_ORDER = ['two-step', 'one-step', 'instant']
const METHODS = [['card', 'Card', CreditCard, 'Visa, Mastercard, Verve'], ['bank', 'Bank transfer', Landmark, 'Naira · instant confirmation'], ['crypto', 'Crypto', Bitcoin, 'USDT, USDC, BTC, ETH']]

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

export default function NewChallenge() {
  const [params] = useSearchParams()
  const { user } = useAuth()
  const [market, setMarket] = useState(MARKET_INFO[params.get('market')] ? params.get('market') : 'forex')
  const PLANS = MARKET_PLANS[market]
  const PLATFORMS = MARKET_INFO[market].platforms
  const [plan, setPlan] = useState(PLANS[params.get('plan')] ? params.get('plan') : 'two-step')
  const [size, setSize] = useState(SIZES.includes(+params.get('size')) ? +params.get('size') : 1000000)
  const [platform, setPlatform] = useState(PLATFORMS[0])
  const [method, setMethod] = useState('card')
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
  const pay = async (test = false) => {
    setPaying(true); setPayErr('')
    try {
      const r = await post('/checkout', { market, model: plan, size, platform, promoCode: applied ? code : undefined, ...(test ? { test: true } : {}) })
      if (r.payUrl) { window.location.href = r.payUrl; return }
      const done = await post(`/checkout/${r.purchase.reference}/dev-confirm`)
      setCreated(done.account)
      setStep(2)
    } catch (e) { setPayErr(e.message) } finally { setPaying(false) }
  }
  const p = PLANS[plan]
  const price = p.prices[size]
  const rate = code.trim().toUpperCase() === 'CERA20' ? 0.2 : 0.1
  const discount = applied ? Math.round(price * rate) : 0
  const total = price - discount

  return (
    <>
      <DashTitle title="New challenge" sub="Configure your account, pay, and get your login in minutes." />
      <Steps step={step} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="cfg" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="space-y-6">
              <Panel title="1. Market">
                <div className="grid gap-3 sm:grid-cols-2">
                  {['forex', 'crypto'].map((m) => (
                    <button key={m} onClick={() => { setMarket(m); setPlatform(MARKET_INFO[m].platforms[0]) }} className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${market === m ? (m === 'crypto' ? 'border-night bg-night text-white' : 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10') : 'border-line hover:border-ink/20'}`}>
                      <span className="flex -space-x-2">{m === 'forex' ? <Pair flags={['eu', 'us']} size={26} /> : <><Coin sym="btc" size={28} /><Coin sym="hype" size={28} /></>}</span>
                      <span><span className="block font-bold">{MARKET_INFO[m].title}</span><span className={`block text-[12.5px] ${market === m && m === 'crypto' ? 'text-white/60' : 'text-ink-3'}`}>on {MARKET_INFO[m].venue} · {MARKET_INFO[m].hours}</span></span>
                    </button>
                  ))}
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
                  {SIZES.map((s) => (
                    <button key={s} disabled={soldOut(s)} onClick={() => setSize(s)} className={`rounded-xl border py-3 text-center transition disabled:cursor-not-allowed disabled:opacity-45 ${s === size && !soldOut(s) ? 'border-brand-500 bg-brand-50 text-brand-700 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                      <div className="num font-semibold">{fmtSize(s)}</div>
                      <div className="num text-[12px] text-ink-4">{soldOut(s) ? 'Sold out' : free ? 'Free' : fmtMoney(p.prices[s])}</div>
                    </button>
                  ))}
                </div>
                {blocked && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">{fmtSize(size)} forex accounts are sold out right now. Pick another size, or check back soon.</div>}
              </Panel>
              <Panel title="4. Platform">
                <div className="grid grid-cols-2 gap-2">
                  {PLATFORMS.map((x) => (
                    <button key={x} onClick={() => setPlatform(x)} className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-[14.5px] font-bold transition ${x === platform ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line hover:border-ink/20'}`}><PlatformIcon name={x} size={16} />{x === 'MT5' ? 'MetaTrader 5' : x}</button>
                  ))}
                </div>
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
              <Panel title="Payment method" action={<span className="text-[12.5px] text-ink-4">Charged in naira</span>}>
                <div className="grid gap-3 sm:grid-cols-3">
                  {METHODS.map(([k, l, I, d]) => (
                    <button key={k} onClick={() => setMethod(k)} className={`rounded-2xl border p-4 text-left transition ${method === k ? 'border-brand-500 bg-brand-50 ring-4 ring-brand-500/10' : 'border-line hover:border-ink/20'}`}>
                      <I size={20} className={method === k ? 'text-brand-600' : 'text-ink-3'} />
                      <div className="mt-3 font-semibold">{l}</div>
                      <div className="text-[12.5px] text-ink-4">{d}</div>
                    </button>
                  ))}
                </div>
                <div className="mt-5 rounded-xl border border-dashed border-line bg-mist/60 p-4 text-[13.5px] leading-relaxed text-ink-3">
                  {method === 'card' && 'You’ll enter card details on our payment partner’s secure page. Cera Funded never sees or stores your card number.'}
                  {method === 'bank' && `You’ll get a one time naira account number for ${fmtMoney(total)}. Your challenge starts as soon as the transfer lands.`}
                  {method === 'crypto' && 'You’ll get a wallet address and QR code. Payments confirm after 1 network confirmation.'}
                  {free && <div className="mt-2 text-[12px] font-semibold text-brand-600">Launch period: challenges are free, so nothing will be charged.</div>}
                </div>
              </Panel>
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
                {applied && <div className="mt-2 text-[12.5px] text-brand-600">Code applied: {rate * 100}% off</div>}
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
                    <button disabled={paying || blocked} onClick={() => pay(false)} className="btn btn-lg btn-primary mt-4 w-full"><Lock size={16} />{paying ? 'Processing' : blocked ? 'Sold out' : free ? 'Get my challenge free' : `Pay ${fmtMoney(total)}`}</button>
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
      </div>
    </>
  )
}
