import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BadgeCheck, Search, XCircle } from 'lucide-react'
import Certificate from '../components/Certificate'
import { useApi } from '../lib/auth'
import { naira } from '../data/plans'

export default function Verify() {
  const { code } = useParams()
  const nav = useNavigate()
  const [q, setQ] = useState(code || '')
  const { data, error, loading } = useApi(code ? `/verify/${code}` : null)
  return (
    <section className="wrap max-w-5xl pb-24 pt-28 sm:pt-36">
      <span className="eyebrow">Certificate verification</span>
      <h1 className="mt-3 text-[32px] font-black tracking-[-0.035em] sm:text-[42px]">Check a Cera certificate</h1>
      <p className="mt-2 text-[16px] text-ink-3">Every certificate has a unique ID and a QR code that links here.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/verify/${q.trim().toUpperCase()}`) }} className="mt-6 flex max-w-lg gap-2 rounded-2xl border border-line bg-white p-2 shadow-card">
        <Search size={18} className="ml-2 self-center text-ink-4" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="CERT2611131234" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] focus:outline-none" />
        <button className="btn btn-md btn-dark font-bold">Verify</button>
      </form>
      {code && !loading && (
        error ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-700"><XCircle />No certificate with ID <b>{code}</b>. It may be mistyped or not genuine.</motion.div>
        ) : data && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 text-brand-800"><BadgeCheck className="text-brand-600" /><span><b>Genuine.</b> {data.title} issued to {data.name} on {new Date(data.issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}{data.amount ? `, ${naira(data.amount)}` : ''}.</span></div>
            <div className="overflow-hidden rounded-[22px] shadow-lift"><Certificate cert={{ code: data.code, kind: data.kind, amount: data.amount, createdAt: data.issuedAt, meta: data.meta }} name={data.name} /></div>
          </motion.div>
        )
      )}
      <div className="mt-10 text-[14px] text-ink-3">Want one of your own? <Link to="/challenges" className="font-bold text-brand-600">Get funded</Link></div>
    </section>
  )
}
