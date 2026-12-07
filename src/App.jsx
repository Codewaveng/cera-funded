import { Suspense, lazy, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import SiteLayout from './components/SiteLayout'
import Home from './pages/Home'
import Challenges from './pages/Challenges'
import Rules from './pages/Rules'
import Payouts from './pages/Payouts'
import Affiliate from './pages/Affiliate'
import About from './pages/About'
import Faq from './pages/Faq'
import Contact from './pages/Contact'
import Leaderboard from './pages/Leaderboard'
import Legal from './pages/Legal'
import NotFound from './pages/NotFound'
import MediaKit from './pages/MediaKit'
import Verify from './pages/Verify'
import { Login, Signup, Forgot, ResetPassword, VerifyEmail } from './pages/auth/Auth'
import DashLayout from './pages/dash/DashLayout'
import { RequireAuth } from './lib/auth'

// Dashboard screens (and Recharts) load on demand to keep the marketing bundle light.
const Overview = lazy(() => import('./pages/dash/Overview'))
const AccountDetail = lazy(() => import('./pages/dash/AccountDetail'))
const NewChallenge = lazy(() => import('./pages/dash/NewChallenge'))
const Admin = lazy(() => import('./pages/dash/Admin'))
const Manager = lazy(() => import('./pages/dash/Manager'))
const Support = lazy(() => import('./pages/dash/Support'))
const pick = (name) => lazy(() => import('./pages/dash/DashPages').then((m) => ({ default: m[name] })))
const DashPayouts = pick('DashPayouts')
const Certificates = pick('Certificates')
const Kyc = pick('Kyc')
const DashAffiliate = pick('DashAffiliate')
const Notifications = pick('Notifications')
const SettingsPage = pick('SettingsPage')
const pickT = (name) => lazy(() => import('./pages/dash/DashTrade').then((m) => ({ default: m[name] })))
const Accounts = pickT('Accounts')
const Terminal = pickT('Terminal')
const Journal = pickT('Journal')
const Calendar = pickT('Calendar')

const Loading = () => <div className="grid min-h-[50vh] place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>

// ?ref=CODE on any page: remember it for sign-up and count one click per browser session
function RefCatcher() {
  const { search } = useLocation()
  useEffect(() => {
    const code = new URLSearchParams(search).get('ref')
    if (!code || !/^[A-Za-z0-9_-]{3,20}$/.test(code)) return
    try {
      localStorage.setItem('cera_ref', code.toUpperCase())
      if (sessionStorage.getItem('cera_ref_click') === code.toUpperCase()) return
      sessionStorage.setItem('cera_ref_click', code.toUpperCase())
    } catch { /* private mode */ }
    fetch('/api/ref/click', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }).catch(() => {})
  }, [search])
  return null
}

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' })
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <RefCatcher />
      <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="challenges" element={<Challenges />} />
          <Route path="rules" element={<Rules />} />
          <Route path="payouts" element={<Payouts />} />
          <Route path="affiliate" element={<Affiliate />} />
          <Route path="about" element={<About />} />
          <Route path="faq" element={<Faq />} />
          <Route path="contact" element={<Contact />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="legal/:slug" element={<Legal />} />
          <Route path="media-kit" element={<MediaKit />} />
          <Route path="verify" element={<Verify />} />
          <Route path="verify/:code" element={<Verify />} />
        </Route>
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="forgot-password" element={<Forgot />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="verify-email" element={<VerifyEmail />} />
        <Route path="dashboard" element={<RequireAuth><DashLayout /></RequireAuth>}>
          <Route index element={<Overview />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="accounts/:id" element={<AccountDetail />} />
          <Route path="terminal" element={<Terminal />} />
          <Route path="journal" element={<Journal />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="new-challenge" element={<NewChallenge />} />
          <Route path="admin" element={<Admin />} />
          <Route path="manager" element={<Manager />} />
          <Route path="support" element={<Support />} />
          <Route path="payouts" element={<DashPayouts />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="kyc" element={<Kyc />} />
          <Route path="affiliate" element={<DashAffiliate />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </>
  )
}
