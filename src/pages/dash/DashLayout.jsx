import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, useApi } from '../../lib/auth'
import { Component } from 'react'

class PageBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidUpdate(prev) { if (prev.path !== this.props.path && this.state.error) this.setState({ error: null }) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <div className="text-[20px] font-black">This page hit an error</div>
        <p className="mt-2 text-[14px] text-ink-3">{String(this.state.error.message || this.state.error)}</p>
        <button onClick={() => window.location.reload()} className="btn btn-md btn-dark mt-5 font-bold">Reload</button>
      </div>
    )
  }
}
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutGrid, Layers, PlusCircle, CandlestickChart, NotebookPen, CalendarDays, Wallet, Users, Trophy, Award, ShieldCheck, Bell, Settings, LogOut, Menu, X, LifeBuoy, Gift } from 'lucide-react'
import Logo from '../../components/Logo'
import { post } from '../../lib/api'
import { promoBanner } from '../../data/plans'

// Until the trader confirms their email (link in the welcome email), the dashboard shows only this screen.
// The server also refuses buying, withdrawals, payout methods and KYC until then.
function VerifyGate() {
  const { user, refresh, logout } = useAuth()
  const nav = useNavigate()
  const [state, setState] = useState('')
  const resend = async () => {
    setState('sending')
    try { const r = await post('/auth/resend-verification'); setState(r.already ? 'done' : 'sent') } catch (e) { setState(e.message) }
  }
  const check = async () => { setState('checking'); await refresh(); setState('still') }
  return (
    <div className="mx-auto max-w-lg pt-6 sm:pt-12">
      <div className="card p-8 text-center sm:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-3xl">✉️</div>
        <h1 className="mt-5 text-[24px] font-black tracking-tight">Confirm your email to continue</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-ink-3">We sent a link to <b className="text-ink">{user.email}</b>. Click it to unlock your dashboard. That's where your MT5 logins, certificates and payout updates arrive.</p>
        <div className="mt-6 grid gap-2">
          <button onClick={check} disabled={state === 'checking'} className="btn btn-lg btn-primary w-full font-bold">{state === 'checking' ? 'Checking…' : "I've confirmed it"}</button>
          <button onClick={resend} disabled={state === 'sending'} className="btn btn-md btn-ghost w-full">{state === 'sending' ? 'Sending…' : 'Resend the email'}</button>
        </div>
        {state === 'sent' && <p className="mt-3 text-[13px] font-semibold text-emerald-700">Sent. Check your inbox and spam folder.</p>}
        {state === 'still' && <p className="mt-3 text-[13px] text-amber-800">Not confirmed yet. Open the email from Cera Funded and click <b>Confirm my email</b>.</p>}
        {state === 'done' && <p className="mt-3 text-[13px] text-emerald-700">Already confirmed. Refresh the page.</p>}
        {state && !['sending', 'sent', 'checking', 'still', 'done'].includes(state) && <p className="mt-3 text-[13px] text-red-700">{state}</p>}
        <p className="mt-6 text-[12.5px] text-ink-4">Wrong email? <button onClick={async () => { await logout(); nav('/signup') }} className="font-semibold text-brand-600 hover:underline">Log out and sign up again</button></p>
      </div>
    </div>
  )
}

const GROUPS = [
  [null, [['/dashboard', 'Trader Desk', LayoutGrid, true], ['/dashboard/accounts', 'Accounts', Layers], ['/dashboard/new-challenge', 'Buy challenge', PlusCircle]]],
  ['Trade', [['/dashboard/journal', 'Trade journal', NotebookPen], ['/dashboard/calendar', 'Economic calendar', CalendarDays]]],
  ['Earn', [['/dashboard/payouts', 'Payouts', Wallet], ['/dashboard/affiliate', 'Affiliate', Users], ['/leaderboard', 'Leaderboard', Trophy]]],
  ['Account', [['/dashboard/certificates', 'Certificates', Award], ['/dashboard/kyc', 'Verification', ShieldCheck], ['/dashboard/notifications', 'Notifications', Bell], ['/dashboard/support', 'Support', LifeBuoy], ['/dashboard/settings', 'Settings', Settings]]],
]

const TITLES = {
  '/dashboard': 'Trader Desk', '/dashboard/accounts': 'Accounts', '/dashboard/new-challenge': 'Buy challenge', '/dashboard/terminal': 'Terminal',
  '/dashboard/journal': 'Trade journal', '/dashboard/calendar': 'Economic calendar', '/dashboard/payouts': 'Payouts', '/dashboard/affiliate': 'Affiliate',
  '/dashboard/certificates': 'Certificates', '/dashboard/kyc': 'Verification', '/dashboard/notifications': 'Notifications', '/dashboard/settings': 'Settings',
  '/dashboard/admin': 'Admin', '/dashboard/manager': 'Affiliate manager', '/dashboard/support': 'Support',
}
const ADMIN_GROUP = ['Admin', [['/dashboard/admin', 'Admin console', ShieldCheck], ['/dashboard/manager', 'Affiliate manager', Users]]]
const MANAGER_GROUP = ['Manage', [['/dashboard/manager', 'Affiliate manager', Users]]]

function Sidebar() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const { data: nd } = useApi('/notifications/unread', { poll: 20000 })
  const unread = nd?.unread || 0
  return (
    <div className="flex h-full flex-col bg-night text-white">
      <Link to="/" className="px-5 py-5"><Logo size={28} dark /></Link>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {(user?.role === 'admin' ? [ADMIN_GROUP, ...GROUPS] : user?.role === 'affiliate_manager' ? [MANAGER_GROUP, ...GROUPS] : GROUPS).map(([g, links]) => (
          <div key={g || 'main'}>
            {g && <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/30">{g}</div>}
            <div className="space-y-0.5">
              {links.map(([to, label, I, end, badge]) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition ${isActive ? 'text-white' : 'text-white/55 hover:bg-white/[.04] hover:text-white'}`}>
                  {({ isActive }) => (
                    <>
                      {isActive && <motion.span layoutId="dash-active" className="absolute inset-0 rounded-xl bg-white/[.07] ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                      {isActive && <motion.span layoutId="dash-bar" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-lime" />}
                      <I size={18} className={`relative ${isActive ? 'text-lime' : ''}`} />
                      <span className="relative flex-1">{label}</span>
                      {badge === 'HL' && <img src="/brand/partners/hyperliquid-mark.svg" alt="" className="relative h-4 w-4" />}
                      {label === 'Notifications' && unread > 0 && <span className="relative grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1.5 text-[11px] font-bold text-ink">{unread}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      {promoBanner() && (
        <div className="m-3 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-4">
          <div className="flex items-center gap-2 text-[12px] font-bold text-lime"><Gift size={14} />OFFER</div>
          <div className="mt-1 text-[15px] font-bold">{promoBanner().percent}% off your next challenge</div>
          <Link to={`/dashboard/new-challenge?code=${promoBanner().code}`} className="btn btn-sm btn-lime mt-3 w-full font-bold">Use {promoBanner().code}</Link>
        </div>
      )}
      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-[13px] font-bold">{(user?.firstName?.[0] || '') + (user?.lastName?.[0] || '')}</span>
        <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-bold">{user ? `${user.firstName} ${user.lastName}` : ''}</div><div className="truncate text-[11.5px] text-white/45">{user?.email}</div></div>
        <button onClick={async () => { await logout(); nav('/login') }} aria-label="Log out" className="grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
      </div>
    </div>
  )
}

export default function DashLayout() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])
  const title = TITLES[pathname] || (pathname.startsWith('/dashboard/accounts/') ? 'Account' : 'Dashboard')
  return (
    <div className="min-h-screen bg-[#F3F5F4]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block"><Sidebar /></aside>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 w-[284px] overflow-hidden shadow-lift lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
              <button className="absolute right-3 top-5 z-10 grid h-9 w-9 place-items-center rounded-full text-white hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
              <Sidebar />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button className="grid h-10 w-10 place-items-center rounded-full border border-line lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
            <div className="min-w-0">
              <div className="hidden text-[12px] text-ink-4 sm:block">Dashboard</div>
              <div className="truncate text-[15px] font-bold">{title}</div>
            </div>
            <div className="flex-1" />
            <span className="hidden items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-[12.5px] text-ink-3 md:flex"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-brand-500" />Markets open · <span className="num font-bold text-ink">WAT 14:32</span></span>
            <Link to="/dashboard/support" className="hidden h-10 items-center gap-2 rounded-full border border-line bg-white px-3 text-[13.5px] font-medium hover:bg-mist sm:flex"><LifeBuoy size={16} />Support</Link>
            <Link to="/dashboard/new-challenge" className="btn btn-sm btn-dark hidden font-bold sm:inline-flex"><PlusCircle size={16} />New challenge</Link>
            <Link to="/dashboard/notifications" className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white hover:bg-mist" aria-label="Notifications">
              <Bell size={18} /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />
            </Link>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {user && user.emailVerified === false && user.role !== 'admin' ? <VerifyGate /> : <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className={`mx-auto ${pathname === '/dashboard/terminal' ? 'max-w-[1600px]' : 'max-w-[1240px]'}`}>
            <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>}>
              <PageBoundary path={pathname}><Outlet /></PageBoundary>
            </Suspense>
          </motion.div>}
        </main>
      </div>
    </div>
  )
}

export function DashTitle({ title, sub, action }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[28px] font-black tracking-[-0.035em] sm:text-[32px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function Panel({ title, action, children, className = '', pad = true }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.1em] text-ink-3">{title}</h2>{action}
        </div>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  )
}
