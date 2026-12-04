import { useState } from 'react'
import { Send } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import { useApi } from '../../lib/auth'
import { post } from '../../lib/api'

// Trader support: send a message to the Cera team and read their replies (they also arrive as notifications).
const errText = (e) => (e?.details ? Object.values(e.details).flat()[0] : e?.message) || 'Something went wrong'
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const TOPICS = ['Payout', 'Account / MT5 login', 'Payment', 'Rules', 'Verification (KYC)', 'Affiliate', 'Other']

function Thread({ t, onDone }) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => { setBusy(true); try { await post(`/tickets/${t._id}/reply`, { message: reply }); setReply(''); onDone() } catch (e) { alert(errText(e)) } finally { setBusy(false) } }
  return (
    <Panel title={`${t.code} · ${t.topic}`} action={<span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${t.status === 'answered' ? 'bg-emerald-50 text-emerald-700' : t.status === 'closed' ? 'bg-mist text-ink-3' : 'bg-amber-50 text-amber-800'}`}>{t.status === 'open' ? 'waiting for us' : t.status}</span>}>
      <div className="space-y-3">
        <div className="rounded-xl bg-mist p-3 text-[14px]"><div className="mb-1 text-[11.5px] text-ink-4">You · {when(t.createdAt)}{t.accountCode ? ` · ${t.accountCode}` : ''}</div><div className="whitespace-pre-wrap">{t.message}</div></div>
        {(t.replies || []).map((r, i) => (
          <div key={i} className={`rounded-xl p-3 text-[14px] ${r.from === 'admin' ? 'ml-6 bg-brand-50' : 'bg-mist'}`}><div className="mb-1 text-[11.5px] text-ink-4">{r.from === 'admin' ? 'Cera support' : 'You'} · {when(r.at)}</div><div className="whitespace-pre-wrap">{r.body}</div></div>
        ))}
        {t.status !== 'closed' && (
          <div className="flex gap-2"><input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply…" className="input flex-1" /><button disabled={busy || !reply.trim()} onClick={send} className="btn btn-md btn-primary"><Send size={15} /></button></div>
        )}
      </div>
    </Panel>
  )
}

export default function Support() {
  const { data, reload } = useApi('/tickets', { poll: 30000 })
  const [f, setF] = useState({ topic: TOPICS[0], accountCode: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { const r = await post('/tickets', { topic: f.topic, accountCode: f.accountCode || undefined, message: f.message }); setMsg({ ok: true, t: `Sent. Your ticket is ${r.ticket.code}. We reply here and in your notifications.` }); setF({ ...f, message: '' }); reload() }
    catch (err) { setMsg({ ok: false, t: errText(err) }) } finally { setBusy(false) }
  }
  return (
    <>
      <DashTitle title="Support" sub="Message the Cera team. Replies show here and in your notifications." />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Panel title="New message">
          <form onSubmit={send} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} className="input">{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
              <input value={f.accountCode} onChange={(e) => setF({ ...f, accountCode: e.target.value })} maxLength={20} placeholder="Account code (optional)" className="input" />
            </div>
            <textarea required minLength={5} maxLength={5000} rows={6} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="How can we help?" className="input h-auto py-3" />
            <button disabled={busy} className="btn btn-md btn-primary w-full font-bold">{busy ? 'Sending…' : 'Send message'}</button>
            {msg && <div className={`rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.t}</div>}
          </form>
        </Panel>
        <div className="space-y-4">
          {(data?.tickets || []).map((t) => <Thread key={t._id} t={t} onDone={reload} />)}
          {data && !data.tickets.length && <div className="card p-10 text-center text-[14px] text-ink-4">No messages yet.</div>}
        </div>
      </div>
    </>
  )
}
