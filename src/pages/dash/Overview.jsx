import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight, PlusCircle, Wallet, LifeBuoy, Users, Share2, Sun, Moon, Sunrise } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, Cell, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { Panel } from './DashLayout'
import { Pill } from '../../components/ui'
import { Stagger, item, Counter } from '../../components/motion'
import { Coin, Pair } from '../../components/Icons'
import { useApi, useAuth } from '../../lib/auth'
import { toView } from '../../lib/accounts'
import { fmtSize, naira } from '../../data/plans'

export const acctStats = (a) => {
  const last = a.equityNow ?? a.series.at(-1).equity
  const pnl = last - a.size
  return { last, pnl, pct: (pnl / a.size) * 100 }
}
export const phaseTone = (a) => (a.status === 'breached' ? 'red' : a.phase === 'Funded' ? 'green' : 'amber')

export function PlatformIcon({ name, size = 18 }) {
  const src = name === 'MT5' ? '/brand/partners/metatrader5-sign.svg' : name === 'cTrader' ? '/brand/partners/ctrader-icon.svg' : '/brand/partners/hyperliquid-mark.svg'
  return <span className={`grid shrink-0 place-items-center rounded-lg ${name === 'Hyperliquid' ? 'bg-night' : 'bg-mist'}`} style={{ width: size + 12, height: size + 12 }}><img src={src} alt={name} width={size} height={size} /></span>
}

export function MarketBadge({ market }) {
  return market === 'crypto'
    ? <span className="chip bg-night py-0.5 text-[11px] text-[#97fce4]"><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-3 w-3" />Crypto</span>
    : <span className="chip bg-brand-50 py-0.5 text-[11px] text-brand-700"><Pair flags={['eu', 'us']} size={12} />Forex</span>
}

export function AccountCard({ a, active }) {
  const s = acctStats(a)
  const up = s.pnl >= 0
  const progress = a.target ? Math.max(0, Math.min(100, (s.pct / a.target) * 100)) : null
  return (
    <Link to={`/dashboard/accounts/${a.id}`} className={`card group block p-5 transition hover:-translate-y-0.5 hover:shadow-lift ${active ? 'ring-2 ring-brand-500' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <PlatformIcon name={a.platform} />
          <div>
            <div className="flex items-center gap-2 text-[15px] font-bold">{a.id}</div>
            <div className="text-[12.5px] text-ink-4">{a.plan} · {fmtSize(a.size)} · {a.platform}</div>
          </div>
        </div>
        <Pill tone={phaseTone(a)}>{a.status === 'breached' ? 'Breached' : a.phase}</Pill>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-[12px] text-ink-4">Equity</div>
          <div className="num text-[20px] font-black tracking-tight">{naira(s.last)}</div>
          <div className={`num text-[12.5px] font-bold ${up ? 'text-brand-600' : 'text-red-500'}`}>{up ? '+' : ''}{naira(s.pnl)} · {Math.abs(s.pct).toFixed(2)}%</div>
        </div>
        <div className="h-12 w-28">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={a.series}><Area dataKey="equity" stroke={up ? '#0FB863' : '#EF4444'} strokeWidth={2} fill={up ? '#0FB86322' : '#EF444422'} dot={false} isAnimationActive={false} /></AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <MarketBadge market={a.market} />
        {progress !== null ? (
          <div className="flex flex-1 items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist"><motion.div className="h-full rounded-full bg-brand-500" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 1 }} /></div>
            <span className="num text-[11.5px] text-ink-4">{progress.toFixed(0)}% to target</span>
          </div>
        ) : <span className="text-[11.5px] text-ink-4">{a.split}% split · payout ready</span>}
        <ArrowUpRight size={16} className="text-ink-4 transition group-hover:text-brand-600" />
      </div>
    </Link>
  )
}

function TierRing({ pct = 64, initials = '' }) {
  const r = 46, c = 2 * Math.PI * r
  return (
    <div className="relative h-[120px] w-[120px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="8" />
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke="#C8F542" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center"><span className="grid h-[78px] w-[78px] place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-800 text-[24px] font-black">{initials}</span></div>
    </div>
  )
}

export default function Overview() {
  const { user } = useAuth()
  const { data, loading } = useApi('/accounts', { poll: 5000 })
  const { data: pay } = useApi('/payouts')
  const accounts = (data?.accounts || []).map((a) => toView(a))
  const active = accounts.filter((a) => a.status === 'active')
  const passed = accounts.filter((a) => a.rawPhase !== 'phase1' && a.model !== 'instant').length
  const paid = (pay?.payouts || []).filter((w) => w.status === 'paid' || w.status === 'approved')
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const paidTotal = paid.reduce((s, w) => s + w.amount, 0)
  const { data: desk } = useApi('/desk', { poll: 15000 })

  return (
    <div className="space-y-5">
      {/* hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-night p-6 text-white sm:p-8">
        <div className="night-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_80%_20%,#000,transparent_70%)]" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[auto_1fr_auto] lg:items-center">
          <div className="flex items-center gap-5">
            <TierRing pct={Math.min(100, 10 + accounts.length * 20)} initials={(user?.firstName?.[0] || '') + (user?.lastName?.[0] || '')} />
            <div>
              <div className="text-[13px] text-white/50">{greet}</div>
              <div className="text-[28px] font-black tracking-tight">{user ? `${user.firstName} ${user.lastName}` : ''}</div>
              <div className="mt-1 flex items-center gap-2"><span className="chip bg-white/10 text-[11.5px] text-white">{user?.tier || 'Bronze'} tier</span><span className="text-[12px] text-white/45">KYC {user?.kyc?.status === 'approved' ? 'verified' : user?.kyc?.status === 'pending' ? 'in review' : 'not started'}</span></div>
            </div>
          </div>
          <Stagger className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-4">
            {[['Active', active.length, ''], ['Passed', passed, ''], ['Payouts', paid.length, ''], ['Total paid', paidTotal, '₦']].map(([l, v, p]) => (
              <motion.div key={l} variants={item} className="bg-night/70 px-4 py-4">
                <div className="text-[11.5px] uppercase tracking-[0.1em] text-white/45">{l}</div>
                <Counter value={v} prefix={p} className={`mt-1 block font-black tracking-tight ${p ? 'text-[18px] text-lime xl:text-[20px]' : 'text-[28px]'}`} />
              </motion.div>
            ))}
          </Stagger>
          <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-col">
            <Link to="/dashboard/new-challenge" className="btn btn-md btn-lime px-3 font-bold"><PlusCircle size={16} />Buy challenge</Link>
            <button className="btn btn-md border border-white/15 px-3 text-white hover:bg-white/10"><Share2 size={16} />Share</button>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[[Wallet, 'Withdraw', '/dashboard/payouts', 'bg-brand-500'], [Users, 'Earn 10%', '/dashboard/affiliate', 'bg-violet-500'], [LifeBuoy, 'Support', '/contact', 'bg-sky-500'], [PlusCircle, 'New challenge', '/dashboard/new-challenge', 'bg-amber-500']].map(([I, l, to, c]) => (
            <Link key={l} to={to} className="flex items-center gap-3 rounded-2xl bg-white/[.05] px-3 py-3 text-[14px] font-bold transition hover:bg-white/[.09]">
              <span className={`grid h-9 w-9 place-items-center rounded-xl text-white ${c}`}><I size={17} /></span>{l}
            </Link>
          ))}
        </div>
      </section>

      {/* accounts */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.1em] text-ink-3">Your accounts</h2>
          <Link to="/dashboard/accounts" className="text-[13px] font-bold text-brand-600">View all</Link>
        </div>
        {!loading && !accounts.length ? (
          <div className="card flex flex-col items-center gap-4 p-10 text-center">
            <div className="flex -space-x-2"><img src="/brand/partners/metatrader5-sign.svg" alt="" className="h-10 w-10 rounded-full bg-white p-1.5 ring-2 ring-white" /><img src="/brand/partners/hyperliquid-mark.svg" alt="" className="h-10 w-10 rounded-full bg-night p-1.5 ring-2 ring-white" /></div>
            <div><div className="text-[18px] font-black">Start your first challenge</div><p className="mt-1 text-[14px] text-ink-3">Forex on Exness MT5 or crypto perps on Hyperliquid, from ₦200K to ₦10M.</p></div>
            <Link to="/dashboard/new-challenge" className="btn btn-md btn-dark font-bold"><PlusCircle size={16} />Buy challenge</Link>
          </div>
        ) : (
          <Stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {accounts.slice(0, 3).map((a) => <motion.div key={a.id} variants={item}><AccountCard a={a} /></motion.div>)}
          </Stagger>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Panel title="Score index" action={<span className="text-[12px] text-ink-4">{desk ? `${desk.trades} closed trades · 90 days` : 'Loading'}</span>}>
          {desk && !desk.enough ? (
            <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
              <div className="grid h-36 w-36 place-items-center rounded-full border-[10px] border-mist text-center"><div><div className="text-[34px] font-black leading-none text-ink-4">{desk.trades}/3</div><div className="mt-1 text-[11px] text-ink-4">trades</div></div></div>
              <div><div className="text-[17px] font-black">Your score unlocks after 3 closed trades</div><p className="mt-1 text-[14px] text-ink-3">We grade consistency, reward to risk, win rate, stop loss use, daily return, drawdown control and activity from your real trades.</p><Link to="/dashboard/terminal" className="btn btn-sm btn-dark mt-4 font-bold">Open terminal</Link></div>
            </div>
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-[auto_1fr]">
              <div className="text-center sm:text-left">
                <Counter value={desk?.score || 0} className="text-[56px] font-black leading-none tracking-tight" /><span className="text-[18px] text-ink-4"> /100</span>
                <div className="mt-2 text-[13px] text-ink-3">Win rate {desk?.winRate ?? 0}%</div>
                <div className="mt-4 space-y-1.5 text-[12.5px]">
                  {(desk?.factors || []).slice(0, 4).map((s) => <div key={s.k} className="flex justify-between gap-6"><span className="text-ink-4">{s.k}</span><span className="num font-bold">{s.v}</span></div>)}
                </div>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={desk?.factors || []} outerRadius="72%">
                    <PolarGrid stroke="#E7ECE9" />
                    <PolarAngleAxis dataKey="k" tick={{ fill: '#7A857F', fontSize: 11 }} />
                    <Radar dataKey="v" stroke="#0FB863" strokeWidth={2} fill="#0FB863" fillOpacity={0.22} dot={{ r: 3, fill: '#C8F542', stroke: '#077842' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="This week" action={<span className={`num text-[13px] font-bold ${(desk?.weekTotal || 0) >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{(desk?.weekTotal || 0) >= 0 ? '+' : ''}{naira(desk?.weekTotal || 0)}</span>}>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={desk?.week || []}>
                <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fill: '#7A857F', fontSize: 12 }} />
                <Tooltip cursor={{ fill: '#F3F5F4' }} formatter={(v) => [naira(v), 'Realised P&L']} labelFormatter={(l, p) => p?.[0]?.payload?.date || l} contentStyle={{ borderRadius: 12, border: '1px solid #E7ECE9' }} />
                <Bar dataKey="v" radius={[8, 8, 8, 8]} minPointSize={3}>{(desk?.week || []).map((x) => <Cell key={x.d} fill={x.v > 0 ? '#0FB863' : x.v < 0 ? '#F87171' : '#E7ECE9'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(desk?.sessions || [{ name: 'Asia' }, { name: 'London' }, { name: 'New York' }]).map((s) => {
              const I = s.name === 'Asia' ? Sunrise : s.name === 'London' ? Sun : Moon
              return (
                <div key={s.name} className="rounded-xl bg-mist p-3">
                  <div className="flex items-center gap-1.5 text-[12px] text-ink-3"><I size={14} />{s.name}</div>
                  <div className="num mt-1 text-[18px] font-black">{s.winRate == null ? 'None' : `${s.winRate}%`}</div>
                  <div className="text-[11px] text-ink-4">{s.trades || 0} trades</div>
                  <div className="mt-1.5 h-1 rounded-full bg-white"><div className="h-full rounded-full bg-brand-500" style={{ width: `${s.winRate || 0}%` }} /></div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Panel title="Behavioural bias" action={<span className="text-[12px] text-ink-4">From your trades</span>}>
          {desk?.bias?.long == null ? (
            <p className="py-8 text-center text-[14px] text-ink-4">Your long and short bias shows after your first trade.</p>
          ) : (
            <>
              <div className="flex items-end justify-between">
                <div><div className="text-[12px] text-ink-4">Long</div><div className="num text-[28px] font-black text-brand-600">{desk.bias.long}%</div></div>
                <div className="text-right"><div className="text-[12px] text-ink-4">Short</div><div className="num text-[28px] font-black text-red-400">{desk.bias.short}%</div></div>
              </div>
              <div className="mt-3 flex h-3 overflow-hidden rounded-full">
                <motion.div className="bg-brand-500" initial={{ width: 0 }} animate={{ width: `${desk.bias.long}%` }} transition={{ duration: 1.2 }} />
                <div className="flex-1 bg-red-300" />
              </div>
            </>
          )}
          <div className="mt-5 grid grid-cols-2 gap-2 text-[13px]">
            {[['Avg hold', fmtHold(desk?.bias?.avgHoldMs)], ['Trades per day', desk?.bias?.tradesPerDay ?? 0], ['Avg position', desk?.bias?.avgPositionPct != null ? `${desk.bias.avgPositionPct}% of account` : 'None'], ['Best hour', desk?.bias?.bestHour || 'None']].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-mist px-3 py-2.5"><div className="text-[11.5px] text-ink-4">{k}</div><div className="num font-bold">{v}</div></div>
            ))}
          </div>
        </Panel>
        <Panel title="Most traded globally" action={<span className="flex items-center gap-1.5 text-[12px] text-ink-4"><span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-brand-500" />Live 24h volume</span>} pad={false}>
          <div className="divide-y divide-line">
            {(desk?.global || []).map((m) => (
              <div key={m.coin} className="flex items-center gap-3 px-5 py-3">
                <Coin sym={m.coin === 'PAXG' ? 'xau' : m.coin.toLowerCase()} size={28} />
                <div className="w-28"><div className="text-[14px] font-bold">{m.label}</div><div className="num text-[11.5px] text-ink-4">${m.price >= 1 ? Number(m.price).toLocaleString('en-US', { maximumFractionDigits: 2 }) : Number(m.price).toFixed(4)}</div></div>
                <div className="flex-1"><div className="h-2 overflow-hidden rounded-full bg-mist"><motion.div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600" initial={{ width: 0 }} animate={{ width: `${m.share}%` }} transition={{ duration: 1 }} /></div></div>
                <div className="num w-20 text-right text-[12.5px] text-ink-4">${m.volume24h >= 1e9 ? `${(m.volume24h / 1e9).toFixed(2)}B` : `${(m.volume24h / 1e6).toFixed(0)}M`}</div>
                <div className={`num w-16 text-right text-[13px] font-bold ${m.change24h >= 0 ? 'text-brand-600' : 'text-red-500'}`}>{m.change24h >= 0 ? '+' : ''}{m.change24h.toFixed(2)}%</div>
              </div>
            ))}
            {!desk && <div className="px-5 py-10 text-center text-[13px] text-ink-4">Loading markets</div>}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function fmtHold(ms) {
  if (!ms) return 'None'
  const m = Math.round(ms / 60000)
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`
}
