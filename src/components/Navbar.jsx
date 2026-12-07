import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, ArrowUpRight } from 'lucide-react'
import Logo from './Logo'
import { useAuth } from '../lib/auth'
import { promoBanner } from '../data/plans'

export const NAV = [
  { to: '/challenges', label: 'Challenges' },
  { to: '/rules', label: 'Trading rules' },
  { to: '/payouts', label: 'Payouts' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/affiliate', label: 'Affiliate' },
  { to: '/about', label: 'About' },
  { to: '/faq', label: 'FAQ' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { user } = useAuth() || {}
  // signed in: "Dashboard" instead of "Log in", so the site never looks logged out
  const account = user ? { to: '/dashboard', label: 'Dashboard' } : { to: '/login', label: 'Log in' }

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const dark = pathname === '/' && !open
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : '' }, [open])

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {promoBanner() && (
        <div className="hidden bg-ink text-white sm:block">
          <div className="wrap flex h-9 items-center justify-center gap-2 text-[13px]">
            <span className="chip bg-lime px-2 py-0.5 text-[11px] font-semibold text-ink">NEW</span>
            <span className="text-white/80">{promoBanner().percent}% off every naira challenge with code <b className="text-white">{promoBanner().code}</b></span>
            <Link to="/challenges" className="inline-flex items-center gap-0.5 font-medium text-lime hover:underline">See plans <ArrowUpRight size={14} /></Link>
          </div>
        </div>
      )}
      <div className={`transition-all duration-300 ${dark ? (scrolled ? 'border-b border-white/10 bg-night/80 backdrop-blur-xl' : 'bg-transparent') : scrolled || open ? 'border-b border-line bg-white/85 backdrop-blur-xl' : 'bg-transparent'}`}>
        <nav className="wrap flex h-16 items-center justify-between">
          <Link to="/" aria-label="Cera Funded home"><Logo dark={dark} /></Link>
          <div className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-full px-3 py-2 text-[14.5px] font-medium transition-colors ${dark ? (isActive ? 'text-white' : 'text-white/65 hover:text-white') : isActive ? 'text-ink' : 'text-ink-3 hover:text-ink'}`}>
                {({ isActive }) => (
                  <span className="relative">
                    {n.label}
                    {isActive && <motion.span layoutId="nav-dot" className="absolute -bottom-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-brand-500" />}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            <Link to={account.to} className={`btn btn-sm px-3 ${dark ? 'text-white/80 hover:text-white' : 'text-ink-2 hover:text-ink'}`}>{account.label}</Link>
            <Link to="/challenges" className={`btn btn-sm font-bold ${dark ? 'btn-lime' : 'btn-primary'}`}>Get funded</Link>
          </div>
          <button className={`grid h-10 w-10 place-items-center rounded-full border lg:hidden ${dark ? 'border-white/15 bg-white/10 text-white' : 'border-line bg-white'}`} onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="h-[calc(100dvh-64px)] overflow-y-auto border-b border-line bg-white lg:hidden"
          >
            <div className="wrap flex flex-col gap-1 py-4">
              {NAV.map((n, i) => (
                <motion.div key={n.to} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                  <NavLink to={n.to} className={({ isActive }) => `flex items-center justify-between rounded-xl px-3 py-3.5 text-lg font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink'}`}>
                    {n.label}<ArrowUpRight size={18} className="text-ink-4" />
                  </NavLink>
                </motion.div>
              ))}
              <NavLink to="/contact" className="rounded-xl px-3 py-3.5 text-lg font-medium text-ink">Contact</NavLink>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Link to={account.to} className="btn btn-md btn-ghost">{account.label}</Link>
                <Link to="/challenges" className="btn btn-md btn-primary">Get funded</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
