// Map API trading accounts to the shape the dashboard components use.
const PLAN = { 'two-step': '2 Step', 'one-step': '1 Step', instant: 'Instant' }
const PHASE = { phase1: 'Phase 1', phase2: 'Phase 2', funded: 'Funded' }

export function toView(a, snapshots = []) {
  const created = new Date(a.createdAt)
  const series = snapshots.length
    ? snapshots.map((s) => ({ day: new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), equity: s.equity, balance: s.balance }))
    : [{ day: 'Start', equity: a.size, balance: a.size }, { day: 'Now', equity: a.equity, balance: a.balance }]
  if (series.length === 1) series.unshift({ day: 'Start', equity: a.size, balance: a.size })
  const breached = a.status === 'breached'
  return {
    _id: a._id,
    id: a.code,
    market: a.market,
    plan: PLAN[a.model],
    model: a.model,
    phase: breached ? 'Breached' : a.status === 'awaiting_link' ? 'Setting up' : a.status === 'provisioning' ? 'Setting up' : PHASE[a.phase],
    rawPhase: a.phase,
    size: a.size,
    status: breached ? 'breached' : a.status,
    platform: a.platform,
    series,
    target: a.rules?.target ? a.rules.target * 100 : null,
    daily: (a.rules?.daily || 0) * 100,
    maxLoss: (a.rules?.maxLoss || 0) * 100,
    trailingEquity: a.rules?.maxLossType === 'trailing-equity',
    split: Math.round((a.rules?.split || 0) * 100),
    created: created.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    equityNow: a.equity,
    balance: a.balance,
    floors: a.floors,
    dailyUsed: a.dailyUsed,
    tradingDays: a.tradingDays?.length || 0,
    minDays: a.rules?.minDays || 0,
    breachReason: a.breachReason,
    mt5: a.mt5,
    raw: a,
  }
}
