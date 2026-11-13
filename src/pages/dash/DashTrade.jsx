import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ExternalLink, Download, Monitor, Wallet, Zap, ShieldCheck, Filter, Plus, Info } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { DashTitle, Panel } from './DashLayout'
import CryptoTerminal from './CryptoTerminal'
import { AccountCard, MarketBadge, PlatformIcon, acctStats, phaseTone } from './Overview'
import { Pill } from '../../components/ui'
import { Segmented } from '../../components/PlanPicker'
import { Coin, Pair } from '../../components/Icons'
import Flag from '../../components/Flag'
import { useApi } from '../../lib/auth'
import { put } from '../../lib/api'
import { toView } from '../../lib/accounts'
import { fmtSize, naira } from '../../data/plans'

/* ---------------- Accounts (filtered list) ---------------- */
export function Accounts() {
  const [market, setMarket] = useState('all')
  const [status, setStatus] = useState('all')
  const { data, loading } = useApi('/accounts', { poll: 5000 })
  const all = (data?.accounts || []).map((a) => toView(a))
  const list = all.filter((a) => (market === 'all' || a.market === market) && (status === 'all' || (status === 'active' ? a.status === 'active' : a.status !== 'active')))
  const capital = list.filter((a) => a.status === 'active').reduce((s, a) => s + a.size, 0)
  return (
    <>
      <DashTitle title="Accounts" sub={`${list.length} accounts · ${naira(capital)} active capital`} action={<Link to="/dashboard/new-challenge" className="btn btn-md btn-dark font-bold"><Plus size={16} />Buy challenge</Link>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 text-[13px] text-ink-4"><Filter size={14} />Filter</span>
        <Segmented id="f-mkt" size="sm" options={[['all', 'All markets'], ['forex', 'Forex'], ['crypto', 'Crypto']]} value={market} onChange={setMarket} />
        <Segmented id="f-st" size="sm" options={[['all', 'Any status'], ['active', 'Active'], ['closed', 'Closed']]} value={status} onChange={setStatus} />
      </div>
      <AnimatePresence mode="popLayout">
        <motion.div layout className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => <motion.div layout key={a.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}><AccountCard a={a} /></motion.div>)}
        </motion.div>
      </AnimatePresence>
      {!loading && !list.length && <div className="card grid place-items-center p-16 text-center text-ink-3">{all.length ? 'No accounts match these filters.' : 'No accounts yet. Buy a challenge to get started.'}</div>}
    </>
  )
}

/* ---------------- Terminal ---------------- */
export function Terminal() {
  const [tab, setTab] = useState('crypto')
  return (
    <>
      <DashTitle title="Terminal" sub="Trade Hyperliquid perps on live prices. Every order, position, TP and SL is tracked on your Cera account." action={<Segmented id="term" options={[['crypto', 'Crypto · Hyperliquid'], ['forex', 'Forex · MT5']]} value={tab} onChange={setTab} />} />
      {tab === 'crypto' ? (
        <CryptoTerminal />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {[['MetaTrader 5', '/brand/partners/metatrader5.svg', 'CeraFunded Server01', ['Windows', 'macOS', 'iOS', 'Android', 'Web']], ['cTrader', '/brand/partners/ctrader-logo-dark.svg', 'cera.ctrader.com', ['Windows', 'iOS', 'Android', 'Web']]].map(([n, logo, server, os]) => (
            <Panel key={n}>
              <img src={logo} alt={n} className="h-9 w-auto" />
              <div className="mt-5 grid grid-cols-2 gap-3 text-[13.5px]">
                <div className="rounded-xl bg-mist p-3"><div className="text-[11.5px] text-ink-4">Server</div><div className="font-bold">{server}</div></div>
                <div className="rounded-xl bg-mist p-3"><div className="text-[11.5px] text-ink-4">Login</div><div className="num font-bold">7208341</div></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">{os.map((o) => <span key={o} className="chip bg-white text-ink-3 ring-1 ring-line">{o}</span>)}</div>
              <div className="mt-5 flex gap-2">
                <button className="btn btn-md btn-dark flex-1 font-bold"><Monitor size={16} />Open web terminal</button>
                <button className="btn btn-md btn-ghost"><Download size={16} />Download</button>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}

/* ---------------- Journal ---------------- */
const monthKey = (d) => d.toISOString().slice(0, 7)
const shiftMonth = (m, n) => { const d = new Date(`${m}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return monthKey(d) }

function JournalEntry({ e, onSaved }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(e.note)
  const [tags, setTags] = useState(e.tags.join(', '))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try { await put(`/journal/${e._id}`, { note, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) }); setOpen(false); onSaved() } finally { setBusy(false) }
  }
  const icon = e.coin === 'PAXG' ? 'xau' : e.coin.toLowerCase()
  return (
    <div className="px-5 py-4">
      <div className="flex gap-4">
        <div className="pt-0.5"><Coin sym={icon} size={28} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><span className="font-bold">{e.coin}</span><Pill tone={e.side === 'long' ? 'green' : 'gray'}>{e.side === 'long' ? 'Long' : 'Short'}</Pill><span className="text-[12px] text-ink-4">{new Date(e.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {e.account} · {e.reason}</span></div>
          <div className="num mt-1 text-[12.5px] text-ink-4">Entry {e.entry?.toLocaleString('en-US', { maximumFractionDigits: 4 })} → exit {e.price?.toLocaleString('en-US', { maximumFractionDigits: 4 })} · size {e.qty?.toFixed(4)}</div>
          {!open && (e.note ? <p className="mt-1.5 text-[14px] text-ink-2">{e.note}</p> : <button onClick={() => setOpen(true)} className="mt-1.5 text-[13px] font-bold text-brand-600">Add a note</button>)}
          {!open && e.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{e.tags.map((t) => <span key={t} className="rounded-md bg-mist px-2 py-0.5 text-[11.5px] text-ink-3">#{t}</span>)}</div>}
          {!open && e.note && <button onClick={() => setOpen(true)} className="mt-1 text-[12px] text-ink-4 hover:text-ink">Edit</button>}
          {open && (
            <div className="mt-2 space-y-2">
              <textarea value={note} onChange={(x) => setNote(x.target.value)} rows={2} placeholder="Why did you take it? What would you change?" className="input h-auto py-2 text-[14px]" />
              <input value={tags} onChange={(x) => setTags(x.target.value)} placeholder="Tags, comma separated: breakout, A setup" className="input h-9 text-[13px]" />
              <div className="flex gap-2"><button disabled={busy} onClick={save} className="btn btn-sm btn-dark font-bold">{busy ? 'Saving' : 'Save'}</button><button onClick={() => setOpen(false)} className="btn btn-sm btn-ghost">Cancel</button></div>
            </div>
          )}
        </div>
        <div className={`num shrink-0 font-bold ${e.realized >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{e.realized >= 0 ? '+' : ''}{naira(e.realized)}</div>
      </div>
    </div>
  )
}

export function Journal() {
  const [month, setMonth] = useState(() => monthKey(new Date(Date.now() + 3600e3)))
  const { data, reload } = useApi(`/journal?month=${month}`)
  const first = new Date(`${month}-01T12:00:00Z`)
  const lead = (first.getUTCDay() + 6) % 7
  const dim = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const days = data?.days || {}
  const vals = Object.values(days)
  const maxAbs = Math.max(1, ...vals.map(Math.abs))
  const net = vals.reduce((a, b) => a + b, 0)
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)]
  const label = first.toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <>
      <DashTitle title="Trade journal" sub="Every closed trade is logged automatically. Add notes and tags to find your edge." />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Panel title={`${label} P&L`} action={<span className="flex gap-1"><button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-lg px-2 py-1 text-[13px] font-bold hover:bg-mist">Prev</button><button onClick={() => setMonth(shiftMonth(month, 1))} className="rounded-lg px-2 py-1 text-[13px] font-bold hover:bg-mist">Next</button></span>}>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-ink-4">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}</div>
          <div className="mt-1.5 grid grid-cols-7 gap-1.5">
            {cells.map((d, i) => {
              if (!d) return <div key={`e${i}`} />
              const k = `${month}-${String(d).padStart(2, '0')}`
              const v = days[k] || 0
              return (
                <motion.div key={k} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: d * 0.01 }} title={v ? naira(v) : 'No trades'}
                  className={`flex aspect-square flex-col justify-between rounded-lg p-1.5 text-[10px] ${v > 0 ? 'bg-brand-500 text-white' : v < 0 ? 'bg-red-100 text-red-600' : 'bg-mist text-ink-4'}`} style={{ opacity: v ? 0.45 + Math.min(Math.abs(v) / maxAbs, 1) * 0.55 : 1 }}>
                  <span>{d}</span>
                  {v !== 0 && <span className="num hidden font-bold sm:block">{v > 0 ? '+' : ''}{Math.abs(v) >= 1000 ? `${Math.round(Math.abs(v) / 1000)}K` : Math.round(Math.abs(v))}</span>}
                </motion.div>
              )
            })}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
            {[['Net', `${net >= 0 ? '+' : ''}${naira(net)}`, net >= 0 ? 'text-brand-600' : 'text-red-500'], ['Green days', vals.filter((v) => v > 0).length, ''], ['Red days', vals.filter((v) => v < 0).length, 'text-red-500']].map(([k, v, c]) => <div key={k} className="rounded-xl bg-mist p-3"><div className="text-[11.5px] text-ink-4">{k}</div><div className={`num font-black ${c}`}>{v}</div></div>)}
          </div>
        </Panel>
        <Panel title={`Closed trades (${data?.entries?.length ?? 0})`} pad={false}>
          <div className="divide-y divide-line">
            {(data?.entries || []).map((e) => <JournalEntry key={e._id} e={e} onSaved={reload} />)}
            {data && !data.entries.length && <div className="px-5 py-14 text-center text-[14px] text-ink-4">No closed trades in {label}. Trades you close in the terminal appear here automatically.</div>}
          </div>
        </Panel>
      </div>
    </>
  )
}

/* ---------------- Economic calendar (live ForexFactory feed) ---------------- */
export function Calendar() {
  const [imp, setImp] = useState(0)
  const [cur, setCur] = useState('all')
  const { data } = useApi('/calendar', { poll: 10 * 60e3 })
  const events = (data?.events || []).filter((e) => e.impact > imp && (cur === 'all' || e.currency === cur))
  const now = Date.now()
  const next = events.find((e) => new Date(e.at).getTime() > now)
  const groups = {}
  for (const e of events) {
    const k = new Date(e.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
    ;(groups[k] = groups[k] || []).push(e)
  }
  const currencies = [...new Set((data?.events || []).map((e) => e.currency))]
  return (
    <>
      <DashTitle title="Economic calendar" sub={`Live from ForexFactory. Times in WAT. ${data?.updatedAt ? `Updated ${new Date(data.updatedAt).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos' })}` : ''}`} action={<Segmented id="imp" size="sm" options={[[0, 'All'], [1, 'Medium +'], [2, 'High only']]} value={imp} onChange={setImp} />} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {['all', ...currencies].map((c) => <button key={c} onClick={() => setCur(c)} className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold ${cur === c ? 'bg-ink text-white' : 'bg-white text-ink-3 ring-1 ring-line'}`}>{c === 'all' ? 'All currencies' : c}</button>)}
      </div>
      {next && (
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl bg-night px-5 py-4 text-white">
          <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-lime">Up next</span>
          {next.cc ? <Flag cc={next.cc} size={22} /> : <span className="text-[12px] font-bold">{next.currency}</span>}
          <span className="font-bold">{next.title}</span>
          <span className="num text-white/60">{new Date(next.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })} WAT</span>
          <span className="ml-auto text-[12.5px] text-white/50">Moves {next.moves}</span>
        </div>
      )}
      <Panel pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[14px]">
            <thead><tr className="text-left text-[12px] uppercase tracking-[0.08em] text-ink-4">{['Time', 'Event', 'Impact', 'Forecast', 'Previous', 'Moves'].map((h) => <th key={h} className="px-5 py-3 font-bold">{h}</th>)}</tr></thead>
            {Object.entries(groups).map(([day, list]) => (
              <tbody key={day}>
                <tr><td colSpan={6} className="bg-mist px-5 py-2 text-[12.5px] font-bold text-ink-3">{day}</td></tr>
                {list.map((e, i) => {
                  const past = new Date(e.at).getTime() < now
                  return (
                    <tr key={e.title + e.at + i} className={`border-t border-line hover:bg-mist/60 ${past ? 'opacity-55' : ''}`}>
                      <td className="num px-5 py-3">{new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}</td>
                      <td className="px-5 py-3"><span className="flex items-center gap-2">{e.cc ? <Flag cc={e.cc} size={18} /> : <span className="rounded bg-mist px-1.5 text-[11px] font-bold">{e.currency}</span>}<span className="font-medium">{e.title}</span></span></td>
                      <td className="px-5 py-3"><span className="flex gap-1">{[1, 2, 3].map((n) => <span key={n} className={`h-2 w-5 rounded-full ${n <= e.impact ? (e.impact === 3 ? 'bg-red-500' : e.impact === 2 ? 'bg-amber-400' : 'bg-brand-400') : 'bg-mist'}`} />)}</span></td>
                      <td className="num px-5 py-3">{e.forecast || 'None'}</td>
                      <td className="num px-5 py-3 text-ink-3">{e.previous || 'None'}</td>
                      <td className="px-5 py-3 text-[13px] text-ink-3">{e.moves}</td>
                    </tr>
                  )
                })}
              </tbody>
            ))}
          </table>
          {!data && <div className="px-5 py-14 text-center text-ink-4">Loading this week’s events</div>}
          {data && !events.length && <div className="px-5 py-14 text-center text-ink-4">No events match these filters.</div>}
        </div>
      </Panel>
    </>
  )
}
