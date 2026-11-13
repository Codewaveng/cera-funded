import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mail, MessageCircle, Send, CheckCircle2 } from 'lucide-react'
import { PageHero, Field } from '../components/ui'
import { Reveal, Stagger, item } from '../components/motion'
import { post } from '../lib/api'

const CHANNELS = [
  [MessageCircle, 'Live chat', 'Average reply under 3 minutes', 'Open chat', '#'],
  [Send, 'Telegram & WhatsApp', '7 days a week, 8am to 11pm WAT', 'Message us', '#'],
  [Mail, 'Email', 'support@cerafunded.com', 'Send email', 'mailto:support@cerafunded.com'],
]

export default function Contact() {
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')
  return (
    <>
      <PageHero eyebrow="Contact & support" title="Talk to a real trader." sub="Questions about rules, payouts or your account? Pick a channel, we usually reply in minutes." />
      <section className="wrap grid gap-10 py-16 sm:py-20 lg:grid-cols-[1fr_1.3fr]">
        <Stagger className="space-y-4">
          {CHANNELS.map(([I, t, s, cta, href]) => (
            <motion.a key={t} href={href} variants={item} className="card group flex items-center gap-4 p-5 transition hover:border-brand-200 hover:shadow-lift">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-500 group-hover:text-white"><I size={20} /></div>
              <div className="flex-1"><div className="font-semibold">{t}</div><div className="text-[14px] text-ink-3">{s}</div></div>
              <span className="hidden text-[14px] font-medium text-brand-600 sm:block">{cta} →</span>
            </motion.a>
          ))}
        </Stagger>
        <Reveal className="card p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {sent ? (
              <motion.div key="ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-[380px] flex-col items-center justify-center text-center">
                <CheckCircle2 size={48} className="text-brand-500" />
                <h3 className="mt-4 text-xl font-semibold">Message received</h3>
                <p className="mt-2 max-w-sm text-ink-3">We’ll reply to your email within a few hours. Ticket <b>{sent}</b>.</p>
                <button className="btn btn-md btn-ghost mt-6" onClick={() => setSent(false)}>Send another</button>
              </motion.div>
            ) : (
              <motion.form key="form" exit={{ opacity: 0 }} onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); setErr(''); try { const r = await post('/contact', { name: f.name, email: f.email, topic: f.topic, accountCode: f.accountCode || undefined, message: f.message }); setSent(r.ticket) } catch (x) { setErr(x.details ? Object.values(x.details).flat()[0] : x.message) } }} className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name"><input name="name" required className="input" placeholder="Ada Okafor" /></Field>
                <Field label="Email"><input name="email" required type="email" className="input" placeholder="you@email.com" /></Field>
                <Field label="Topic" className="sm:col-span-2">
                  <select name="topic" className="input"><option>Challenges & pricing</option><option>Payouts</option><option>Account / KYC</option><option>Affiliate</option><option>Other</option></select>
                </Field>
                <Field label="Account ID (optional)" className="sm:col-span-2"><input name="accountCode" className="input" placeholder="CF000000" /></Field>
                <Field label="Message" className="sm:col-span-2"><textarea name="message" required minLength={5} rows="5" className="input h-auto py-3" placeholder="How can we help?" /></Field>
                {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700 sm:col-span-2">{err}</div>}<button className="btn btn-lg btn-primary sm:col-span-2">Send message</button>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </section>
    </>
  )
}
