import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo'

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="grid-bg mask-fade-b absolute inset-0" />
      <div className="wrap relative py-6"><Link to="/"><Logo /></Link></div>
      <div className="wrap relative flex flex-1 flex-col items-center justify-center pb-24 text-center">
        <svg viewBox="0 0 420 160" className="w-full max-w-md">
          <motion.path d="M10 40 C 60 40, 70 30, 110 50 S 170 60, 200 70 S 250 150, 300 140 S 360 150, 410 150" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: 'easeInOut' }} />
          <motion.circle cx="410" cy="150" r="7" fill="#EF4444" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.6 }} />
        </svg>
        <div className="num mt-6 text-[96px] font-semibold leading-none tracking-[-0.06em] sm:text-[140px]">404</div>
        <h1 className="mt-2 text-2xl font-semibold">This page hit its max drawdown.</h1>
        <p className="mt-3 max-w-md text-ink-3">The link you followed is closed or never existed. Let’s get you back to a funded position.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/" className="btn btn-lg btn-primary"><ArrowLeft size={18} /> Back to home</Link>
          <Link to="/challenges" className="btn btn-lg btn-ghost">View challenges</Link>
        </div>
      </div>
    </div>
  )
}
