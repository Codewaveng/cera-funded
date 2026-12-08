import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Copy, Eye, EyeOff, Check, Wallet, RotateCcw } from 'lucide-react'
import { DashTitle, Panel } from './DashLayout'
import EquityChart from './EquityChart'
import { Pill } from '../../components/ui'
import { Segmented } from '../../components/PlanPicker'
import { useApi } from '../../lib/auth'
import { get } from '../../lib/api'
import { toView } from '../../lib/accounts'
import { fmtSize, naira } from '../../data/plans'
import { acctStats, phaseTone, PlatformIcon } from './Overview'

const SYMBOLS = { forex: ['EURUSD', 'XAUUSD', 'GBPUSD', 'USDJPY', 'GBPJPY', 'NAS100'], crypto: ['BTC', 'ETH', 'HYPE', 'SOL', 'XRP', 'DOGE'] }

function trades(a) {
  let s = (a.size % 97) + a.id.length
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const syms = SYMBOLS[a.market] || SYMBOLS.forex
  return Array.from({ length: 9 }, (_, i) => {
    const pnl = (r() - 0.38) * a.size * 0.012
    return { id: 880120 + i * 7, symbol: syms[Math.floor(r() * syms.length)], side: r() > 0.5 ? 'Buy' : 'Sell', lots: (r() * 2 + 0.1).toFixed(2), opened: a.series[Math.max(0, a.series.length - 1 - i * 2)].day, pnl }
  })
}

function Objective({ label, value, limit, unit = '%', good, sub }) {
  const pct = Math.min(100, (value / limit) * 100)
  const ok = good ? pct >= 100 : pct < 80
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex items-center justify-between text-[13.5px]">
        <span className="text-ink-3">{label}</span>
        <Pill tone={good ? (pct >= 100 ? 'green' : 'gray') : ok ? 'green' : 'amber'}>{good ? (pct >= 100 ? <><Check size={12} />Met</> : 'In progress') : ok ? 'Safe' : 'Caution'}</Pill>
      </div>
      <div className="num mt-3 text-[20px] font-semibold">{value.toFixed(unit === '%' ? 2 : 0)}{unit} <span className="text-[13px] font-normal text-ink-4">of {limit}{unit}</span></div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-mist">
        <motion.div className={`h-full rounded-full ${good ? 'bg-brand-500' : ok ? 'bg-brand-400' : 'bg-amber-400'}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      {sub && <div className="mt-2 text-[12px] text-ink-4">{sub}</div>}
    </div>
  )
}

function Cred({ label, value, secret }) {
  const [show, setShow] = useState(!secret)
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-mist px-3.5 py-2.5">
      <div className="min-w-0"><div className="text-[11.5px] text-ink-4">{label}</div><div className="num truncate text-[14px] font-medium">{show ? value : '••••••••••'}</div></div>
      <div className="flex gap-1">
        {secret && <button onClick={() => setShow(!show)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" aria-label="Toggle">{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>}
        <button onClick={() => { navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200) }} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" aria-label="Copy">{copied ? <Check size={15} className="text-brand-600" /> : <Copy size={15} />}</button>
      </div>
    </div>
  )
}

function Mt5Login({ code, mt5 }) {
  const [pw, setPw] = useState(null)
  const [err, setErr] = useState('')
  const reveal = async () => {
    setErr('')
    try { setPw((await get(`/accounts/${code}/credentials`)).password || '') } catch (x) { setErr(x.message) }
  }
  return (
    <div className="space-y-2.5">
      <Cred label="Login" value={mt5.login} />
      <Cred label="Server" value={mt5.server} />
      {pw != null
        ? <Cred label="Password" value={pw} secret />
        : <button onClick={reveal} className="flex w-full items-center justify-between rounded-xl bg-night/[.03] px-4 py-3 text-left hover:bg-night/[.06]"><span><span className="block text-[11.5px] text-ink-4">Password</span><span className="text-[14px] font-medium">Show password</span></span><Eye size={15} /></button>}
      {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{err}</div>}
    </div>
  )
}

function SettingUp() {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-800">
      <span className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
      <span>We are assigning your Exness MT5 demo. Your login, server and password show up here automatically, usually within a few minutes. You also get a notification.</span>
    </div>
  )
}
export default function AccountDetail() {
  const { id } = useParams()
  const { data: res, error, reload } = useApi(`/accounts/${id}`, { poll: 8000 })
  const [range, setRange] = useState('all')
  if (error?.status === 404) return <Navigate to="/dashboard/accounts" replace />
  if (!res) return <div className="grid min-h-[50vh] place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
  const a = toView(res.account, res.equity)
  const s = acctStats(a)
  const data = range === 'all' ? a.series : a.series.slice(-30)
  const today = s.last - (res.account.dayStartBalance ?? a.size)
  const dd = Math.max(0, ((Math.max(res.account.highWater, a.size) - s.last) / a.size) * 100)
  const floor = Math.max(a.floors?.max ?? a.size * (1 - a.maxLoss / 100), 0)
  const target = a.floors?.target ?? null
  const list = (res.fills || []).filter((f) => f.action?.startsWith('Close')).map((f) => ({ id: String(f._id).slice(-6).toUpperCase(), symbol: f.coin, side: f.action.endsWith('long') ? 'Buy' : 'Sell', lots: f.qty.toFixed(4), opened: new Date(f.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), pnl: f.realized }))
  const wins = list.filter((t) => t.pnl > 0)
  const breached = a.status === 'breached'

  return (
    <>
      <Link to="/dashboard/accounts" className="mb-4 inline-flex items-center gap-1.5 text-[14px] text-ink-3 hover:text-ink"><ArrowLeft size={16} />All accounts</Link>
      <DashTitle
        title={<span className="flex flex-wrap items-center gap-3">{a.id}<Pill tone={phaseTone(a)} className="text-[12.5px]">{breached ? 'Breached' : a.phase}</Pill></span>}
        sub={`${a.plan} · ${fmtSize(a.size)} · ${a.platform} · started ${a.created}`}
        action={breached
          ? <Link to={`/dashboard/new-challenge?market=${a.market}&plan=${a.model}&size=${a.size}`} className="btn btn-md btn-dark"><RotateCcw size={16} />Start a new challenge</Link>
          : a.phase === 'Funded' ? <Link to="/dashboard/payouts" className="btn btn-md btn-primary"><Wallet size={16} />Request payout</Link> : null}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Balance', naira(a.series.at(-1).balance)],
          ['Equity', naira(s.last)],
          ['Total P&L', `${s.pnl >= 0 ? '+' : ''}${naira(s.pnl)}`, s.pnl >= 0],
          ['Today', `${today >= 0 ? '+' : ''}${naira(today)}`, today >= 0]].map(([l, v, up]) => (
          <div key={l} className="card p-4 sm:p-5">
            <div className="text-[13px] text-ink-3">{l}</div>
            <div className={`num mt-2 text-[17px] font-semibold tracking-tight sm:text-[22px] ${up === undefined ? '' : up ? 'text-brand-600' : 'text-red-500'}`}>{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="Equity curve" action={<Segmented id="rng" size="sm" options={[['7d', '7D'], ['all', 'All']]} value={range} onChange={setRange} />}>
          <EquityChart data={data} start={a.size} floor={floor} target={target} breached={breached} />
          <div className="mt-3 flex gap-5 text-[12.5px] text-ink-3">
            <span className="flex items-center gap-1.5"><span className={`h-0.5 w-4 ${breached ? 'bg-red-500' : 'bg-brand-500'}`} />Equity</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#A7B3AD]" />Balance</span>
          </div>
        </Panel>
        <Panel title={a.market === 'crypto' ? 'Hyperliquid access' : 'Login credentials'} action={<PlatformIcon name={a.platform} size={16} />}>
          {a.market === 'crypto' ? (
            <>
              <div className="space-y-2.5">
                <Cred label="Account" value={a.id} />
                <Cred label="Venue" value="Hyperliquid perps, live prices" />
              </div>
              <Link to="/dashboard/terminal" className="btn btn-md mt-4 w-full bg-night font-bold text-white hover:bg-night-3"><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-4 w-4" />Open terminal</Link>
              <div className="mt-4 rounded-xl bg-night/[.04] p-4 text-[13px] leading-relaxed text-ink-2">Profit split: <b>{a.split}%</b>. Leverage BTC and ETH 1:10, alts 1:5. Funding is counted in your P&L.</div>
            </>
          ) : (
            a.mt5?.login ? (
              <>
                <Mt5Login code={a.id} mt5={a.mt5} />
                <div className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-3"><span className={`h-2 w-2 rounded-full ${a.mt5.lastError ? 'bg-red-500' : 'bg-brand-500'}`} />{a.mt5.state === 'mock' ? 'Demo tracking (no MT5 bridge connected)' : a.mt5.state === 'waiting_sync' && !res.account.lastSyncedAt ? 'Login ready. Live balance tracking starts shortly' : a.mt5.lastError ? 'Sync paused, we are on it' : `Tracked live${res.account.lastSyncedAt ? `, synced ${new Date(res.account.lastSyncedAt).toLocaleTimeString('en-GB')}` : ''}`}</div>
                <div className="mt-4 rounded-xl bg-brand-50 p-4 text-[13px] leading-relaxed text-brand-800">Log in with MetaTrader 5 on desktop or mobile. {a.mt5.currency === 'NGN' ? <>Your MT5 account is in naira: starting balance <b>{naira(a.size)}</b>.</> : <>Starting balance <b>${Math.round(a.mt5.startUsd).toLocaleString()}</b> = {naira(a.size)}, so every $1 is {naira(a.size / a.mt5.startUsd)}.</>} Trade symbols ending in <b>m</b> (e.g. EURUSDm). Profit split <b>{a.split}%</b>.</div>
              </>
            ) : <SettingUp />          )}
        </Panel>
      </div>

      <h2 className="mb-3 mt-8 text-[17px] font-semibold">Trading objectives</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {a.daily > 0 && <Objective label="Daily loss" value={Math.max(0, -today / a.size * 100)} limit={a.daily} sub="Resets 00:00 WAT" />}
        <Objective label={a.trailingEquity ? `${a.maxLoss}% trailing drawdown` : 'Max loss'} value={Math.max(0, breached ? a.maxLoss : dd)} limit={a.maxLoss} sub={a.trailingEquity ? `Floor ${naira(floor)}, follows your highest equity` : `Equity floor ${naira(floor)}`} />
        {a.target ? <Objective label="Profit target" value={Math.max(0, s.pct)} limit={a.target} good sub={`Target ${naira(target)}`} /> : <Objective label="Profit" value={Math.max(0, s.pct)} limit={10} good sub={`First payout at 10% · split ${a.split}%`} />}
        {a.minDays > 0 && <Objective label="Trading days" value={a.tradingDays} limit={Math.max(1, a.minDays)} unit=" days" good sub={`Minimum ${a.minDays} days`} />}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_1.6fr]">
        <Panel title="Statistics">
          <dl className="grid grid-cols-2 gap-x-6">
            {(() => {
              const gw = wins.reduce((x, t) => x + t.pnl, 0)
              const gl = Math.abs(list.filter((t) => t.pnl <= 0).reduce((x, t) => x + t.pnl, 0))
              return [['Win rate', list.length ? `${Math.round((wins.length / list.length) * 100)}%` : 'None'], ['Trades', list.length], ['Avg. win', naira(gw / Math.max(1, wins.length))], ['Avg. loss', naira(-gl / Math.max(1, list.length - wins.length))],
                ['Size traded', list.reduce((x, t) => x + +t.lots, 0).toFixed(3)], ['Profit factor', gl ? (gw / gl).toFixed(2) : 'None'], ['Equity now', naira(s.last)], ['Daily room used', `${Math.round((a.dailyUsed || 0) * 100)}%`]]
            })().map(([k, v]) => (
              <div key={k} className="border-b border-dashed border-line py-3"><dt className="text-[12.5px] text-ink-4">{k}</dt><dd className="num mt-0.5 font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Panel>
        <Panel title="Recent trades" pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[14px]">
              <thead><tr className="text-left text-[12.5px] text-ink-4">{['Ticket', 'Symbol', 'Side', 'Lots', 'Opened', 'P&L'].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((t) => (
                  <tr key={t.id} className="border-t border-line hover:bg-mist/60">
                    <td className="num px-5 py-3 text-ink-4">#{t.id}</td>
                    <td className="px-5 py-3 font-medium">{t.symbol}</td>
                    <td className="px-5 py-3"><Pill tone={t.side === 'Buy' ? 'green' : 'gray'}>{t.side}</Pill></td>
                    <td className="num px-5 py-3">{t.lots}</td>
                    <td className="px-5 py-3 text-ink-3">{t.opened}</td>
                    <td className={`num px-5 py-3 font-semibold ${t.pnl >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{t.pnl >= 0 ? '+' : ''}{naira(t.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <div className="px-5 py-10 text-center text-[13.5px] text-ink-4">{a.market === 'crypto' ? 'No closed trades yet. Open the terminal to trade.' : 'Trades on your Exness MT5 demo show in your MT5 history. Equity syncs here every minute.'}</div>}
          </div>
        </Panel>
      </div>
    </>
  )
}
