import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { post } from '../../lib/api'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, ArrowRight, MailCheck, Check } from 'lucide-react'
import Logo, { Mark } from '../../components/Logo'
import { Field } from '../../components/ui'

const ease = [0.22, 1, 0.36, 1]
// where to go after logging in or signing up: only paths on this site
const safeNext = (params) => { const n = params.get('next') || ''; return n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard' }
const withNext = (path, params) => (params.get('next') ? `${path}?next=${encodeURIComponent(params.get('next'))}` : path)

function AuthLayout({ title, sub, children, foot }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Link to="/" className="self-start"><Logo /></Link>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <h1 className="text-[30px] font-semibold tracking-[-0.035em]">{title}</h1>
          {sub && <p className="mt-2 text-[15px] text-ink-3">{sub}</p>}
          <div className="mt-8">{children}</div>
          {foot && <div className="mt-8 text-center text-[14px] text-ink-3">{foot}</div>}
        </motion.div>
        <div className="text-center text-[12px] text-ink-4">© Cera Funded · <Link to="/legal/terms" className="hover:text-ink">Terms</Link> · <Link to="/legal/privacy" className="hover:text-ink">Privacy</Link></div>
      </div>
      <div className="relative hidden overflow-hidden bg-brand-950 lg:block">
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,.18)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full bg-brand-500/40 blur-[120px]" />
        <div className="absolute -bottom-40 -left-20 h-[420px] w-[420px] rounded-full bg-lime/15 blur-[120px]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-2 text-[13px] text-white/60"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-lime" /> 1,284 traders online now</div>
          <div>
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease, delay: 0.2 }}><Mark size={72} /></motion.div>
            <h2 className="mt-8 max-w-md text-[40px] font-semibold leading-[1.05] tracking-[-0.04em]">Your discipline is the only capital you need.</h2>
            <ul className="mt-8 space-y-3 text-[15px] text-white/75">
              {['Naira accounts up to ₦10,000,000', 'Forex on MetaTrader 5', 'Paid to your Nigerian bank in 24h'].map((t, i) => (
                <motion.li key={t} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.1 }} className="flex items-center gap-3">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-lime text-ink"><Check size={14} strokeWidth={3} /></span>{t}
                </motion.li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <p className="text-[15px] leading-relaxed text-white/80">“The dashboard tells me exactly where I stand before I place a trade. That alone kept me in the game.”</p>
            <div className="mt-3 text-[13px] text-white/50">Chinedu O. · Funded 2 Step ₦10M (sample)</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Password({ label = 'Password', ...p }) {
  const [show, setShow] = useState(false)
  return (
    <Field label={label}>
      <div className="relative">
        <input type={show ? 'text' : 'password'} className="input pr-11" required minLength={8} {...p} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-4 hover:text-ink" aria-label="Show password">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </Field>
  )
}

// referral code saved when the visitor first landed with ?ref= (see App.jsx)
const storedRef = () => { try { return localStorage.getItem('cera_ref') } catch { return null } }

function FormError({ error }) {
  if (!error) return null
  return <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-700">{error}</div>
}

export function Login() {
  const nav = useNavigate()
  const { login, user, ready } = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try { await login(f.get('email'), f.get('password')); nav(safeNext(params), { replace: true }) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  if (ready && user && !busy) return <Navigate to={safeNext(params)} replace />
  return (
    <AuthLayout title="Welcome back" sub="Log in to your trader dashboard." foot={<>New to Cera? <Link to={withNext('/signup', params)} className="font-medium text-brand-600 hover:underline">Create an account</Link></>}>
      <form className="space-y-4" onSubmit={submit}>
        <FormError error={error} />
        <Field label="Email"><input name="email" type="email" required className="input" placeholder="you@email.com" autoComplete="email" /></Field>
        <Password name="password" minLength={1} autoComplete="current-password" placeholder="••••••••" />
        <div className="flex items-center justify-between text-[14px]">
          <label className="flex items-center gap-2 text-ink-3"><input type="checkbox" className="h-4 w-4 accent-brand-500" /> Remember me</label>
          <Link to="/forgot-password" className="font-medium text-brand-600 hover:underline">Forgot password?</Link>
        </div>
        <button disabled={busy} className="btn btn-lg btn-primary w-full">{busy ? 'Logging in' : 'Log in'} <ArrowRight size={18} /></button>
      </form>
    </AuthLayout>
  )
}

export function Signup() {
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const { signup, user, ready } = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const score = [/.{8,}/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length
  const submit = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true); setError('')
    try {
      await signup({ firstName: f.firstName, lastName: f.lastName, email: f.email, password: pw, country: f.country === 'OTHER' ? 'XX' : f.country, ref: params.get('ref') || storedRef() || undefined })
      nav(safeNext(params), { replace: true })
    } catch (err) { setError(err.details ? Object.values(err.details).flat()[0] || err.message : err.message) } finally { setBusy(false) }
  }
  if (ready && user && !busy) return <Navigate to={safeNext(params)} replace />
  return (
    <AuthLayout title="Create your account" sub="Takes under a minute. No card needed to sign up." foot={<>Already have an account? <Link to={withNext('/login', params)} className="font-medium text-brand-600 hover:underline">Log in</Link></>}>
      <form className="space-y-4" onSubmit={submit}>
        <FormError error={error} />
        {(params.get('ref') || storedRef()) && <div className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-[13.5px] text-brand-800">Referred by code <b>{params.get('ref') || storedRef()}</b></div>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name"><input name="firstName" required className="input" autoComplete="given-name" /></Field>
          <Field label="Last name"><input name="lastName" required className="input" autoComplete="family-name" /></Field>
        </div>
        <Field label="Email"><input name="email" type="email" required className="input" placeholder="you@email.com" autoComplete="email" /></Field>
        <Field label="Country of residence">
          <select name="country" className="input" defaultValue="NG">
            <option value="NG">Nigeria</option><option value="GH">Ghana</option><option value="KE">Kenya</option><option value="ZA">South Africa</option><option value="GB">United Kingdom</option><option value="US">United States</option><option value="IN">India</option><option value="OTHER">Other</option>
          </select>
        </Field>
        <Password value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
        <div className="flex gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < score ? (score > 2 ? 'bg-brand-500' : 'bg-amber-400') : 'bg-line'}`} />)}</div>
        <label className="flex items-start gap-2 text-[13.5px] text-ink-3">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 accent-brand-500" />
          <span>I’m 18+ and agree to the <Link to="/legal/terms" className="text-brand-600 underline">Terms</Link>, <Link to="/legal/privacy" className="text-brand-600 underline">Privacy Policy</Link> and <Link to="/legal/risk" className="text-brand-600 underline">Risk Disclosure</Link>.</span>
        </label>
        <button disabled={busy} className="btn btn-lg btn-primary w-full">{busy ? 'Creating account' : 'Create account'} <ArrowRight size={18} /></button>
      </form>
    </AuthLayout>
  )
}

// The link in the welcome email lands here and confirms the address.
export function VerifyEmail() {
  const [params] = useSearchParams()
  const { user, refresh } = useAuth()
  const [state, setState] = useState({ busy: true, ok: false, err: '' })
  useEffect(() => {
    const token = params.get('token') || ''
    post('/auth/verify-email', { token })
      .then(() => { setState({ busy: false, ok: true, err: '' }); refresh?.().catch?.(() => {}) })
      .catch((x) => setState({ busy: false, ok: false, err: x.message }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AuthLayout title={state.busy ? 'Confirming your email…' : state.ok ? 'Email confirmed ✅' : 'Link not valid'}
      sub={state.busy ? 'One moment.' : state.ok ? 'Thanks! Your MT5 logins, certificates and payout updates will come to this address.' : state.err}
      foot={<Link to={user ? '/dashboard' : '/login'} className="font-medium text-brand-600 hover:underline">{user ? 'Go to my dashboard →' : 'Log in →'}</Link>}>
      {!state.busy && (state.ok
        ? <Link to={user ? '/dashboard/new-challenge' : '/login'} className="btn btn-lg btn-primary w-full font-bold">{user ? 'Pick my first challenge' : 'Log in'}</Link>
        : <p className="text-[14px] text-ink-3">Log in and use <b>Resend email</b> on your dashboard to get a fresh link.</p>)}
    </AuthLayout>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [err, setErr] = useState('')
  const [ok, setOk] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    if (f.password !== f.confirm) return setErr('Passwords do not match')
    try { await post('/auth/reset', { token: params.get('token') || '', password: f.password }); setOk(true); setTimeout(() => nav('/login'), 1800) } catch (x) { setErr(x.message) }
  }
  return (
    <AuthLayout title={ok ? 'Password updated' : 'Choose a new password'} sub={ok ? 'Taking you to log in.' : 'At least 8 characters.'} foot={<Link to="/login" className="font-medium text-brand-600 hover:underline">← Back to log in</Link>}>
      {!ok && (
        <form onSubmit={submit} className="space-y-4">
          <FormError error={err} />
          <Password name="password" autoComplete="new-password" placeholder="New password" />
          <Password name="confirm" label="Confirm password" autoComplete="new-password" placeholder="Repeat it" />
          <button className="btn btn-lg btn-primary w-full">Update password</button>
        </form>
      )}
    </AuthLayout>
  )
}

export function Forgot() {
  const [sent, setSent] = useState(false)
  const [devLink, setDevLink] = useState('')
  return (
    <AuthLayout title={sent ? 'Check your inbox' : 'Reset your password'} sub={sent ? 'If an account exists for that email, a reset link is on its way. It expires in 30 minutes.' : 'Enter your email and we’ll send you a reset link.'}
      foot={<Link to="/login" className="font-medium text-brand-600 hover:underline">← Back to log in</Link>}>
      <AnimatePresence mode="wait">
        {sent ? (
          <motion.div key="s" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card flex flex-col items-center p-8 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600"><MailCheck size={26} /></div>
            {devLink && <Link to={devLink} className="btn btn-md btn-dark mt-6 font-bold">Open reset link (dev)</Link>}
            <button className="btn btn-md btn-ghost mt-3" onClick={() => setSent(false)}>Resend email</button>
          </motion.div>
        ) : (
          <motion.form key="f" exit={{ opacity: 0 }} className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await post('/auth/forgot', { email: new FormData(e.currentTarget).get('email') }).catch(() => ({})); setDevLink(r.devResetToken ? `/reset-password?token=${r.devResetToken}` : ''); setSent(true) }}>
            <Field label="Email"><input name="email" type="email" required className="input" placeholder="you@email.com" /></Field>
            <button className="btn btn-lg btn-primary w-full">Send reset link</button>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthLayout>
  )
}
