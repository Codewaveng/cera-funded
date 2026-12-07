// Rule engine shared by crypto and forex accounts.
import { TradingAccount, Snapshot, Certificate, Notification, User } from '../models/index.js'
import { certCode, displayName, watDayKey } from '../lib/http.js'
import { emailUser } from './mailer.js'
import { rulesFor } from './plans.js'

const lastSnap = new Map()

// Breach floors. 'trailing-equity' (Cera Prop rule): starts at 80% of the starting balance and follows the
// highest equity (floating P&L included) up forever, 20% of the starting balance below it. It never moves down.
// daily is null when the plan has no daily loss limit. Older accounts keep the rules they were bought with.
export function floors(a) {
  const r = a.rules
  const daily = r.daily ? a.dayStartBalance - a.size * r.daily : null
  const max = r.maxLossType === 'trailing-equity' ? Math.max(a.highWater, a.size) - a.size * r.maxLoss
    : r.maxLossType === 'trailing' ? Math.min(a.highWater - a.size * r.maxLoss, a.size) : a.size * (1 - r.maxLoss)
  // rounded to the kobo: 50,000 x 1.1 is 55,000.000000000004 in floating point, so exactly +10% would not pass
  return { daily, max, target: r.target ? Math.round(a.size * (1 + r.target) * 100) / 100 : null }
}

const PREF = { risk: 'risk', phase: 'phase', payout: 'payout' }
// opts.email: also send it by email ({ subject?, cta, link }). Emails go out in the background; a failed email
// never blocks the action. The trader's alert switches in Settings apply to both.
export async function notify(user, type, title, body, opts = {}) {
  if (PREF[type]) {
    const u = await User.findById(user).select('settings').lean()
    if (u?.settings?.alerts?.[PREF[type]] === false) return null
  }
  const n = await Notification.create({ user, type, title, body })
  // opts.email can set kind, priority, badge, tone, details, cta, link, and override subject/title/body for the email
  if (opts.email) emailUser(user, { subject: title, title, body, ...opts.email }).catch(() => {})
  return n
}

/**
 * Evaluate an account after its equity/balance changed.
 * opts.closeAll: async fn that flattens the account (crypto) when breached.
 * opts.hasOpen: whether the account still has open positions (targets only pass when flat).
 */
export async function evaluate(acctId, { equity, balance, hasOpen = false, closeAll } = {}) {
  const a = await TradingAccount.findById(acctId)
  if (!a || a.status !== 'active') return { status: a?.status }
  const now = new Date()
  const today = watDayKey(now)
  if (balance != null) a.balance = balance
  if (equity != null) a.equity = equity

  // day rollover at 00:00 WAT
  if (a.dayKey !== today) {
    if (a.dayKey) a.bestDayProfit = Math.max(a.bestDayProfit || 0, a.balance - a.dayStartBalance)
    a.dayKey = today
    a.dayStartBalance = a.balance
  }
  // the trailing peak follows equity on the new rule, closed balance on older plans
  a.highWater = Math.max(a.highWater, a.rules.maxLossType === 'trailing-equity' ? a.equity : a.balance)

  const f = floors(a)
  let event = null
  const dailyHit = f.daily != null && a.equity <= f.daily
  if (dailyHit || a.equity <= f.max) {
    const reason = dailyHit ? 'Daily loss limit' : a.rules.maxLossType === 'trailing-equity' ? '20% trailing drawdown' : 'Max loss limit'
    a.status = 'breached'
    a.breachedAt = now
    a.breachReason = reason
    a.history.push({ at: now, event: 'breached', note: reason })
    event = 'breached'
    await a.save()
    if (closeAll) await closeAll(a)
    await notify(a.user, 'risk', `${a.code} breached`, `${reason} was hit at equity ₦${Math.round(a.equity).toLocaleString('en-NG')}. The account is closed under the rules. You can start a new challenge any time.`, { email: { kind: 'breach', priority: 2, tone: 'red', badge: 'Account closed', subject: `${a.code} hit its drawdown limit`, title: `${a.code} is closed`, details: [['Account', a.code], ['Reason', reason], ['Equity at close', `₦${Math.round(a.equity).toLocaleString('en-NG')}`]], body: 'The account is closed under the challenge rules. It happens to every trader at some point: start a fresh challenge when you are ready.', cta: 'Start a new challenge', link: '/dashboard/new-challenge' } })
    return { status: 'breached', event }
  }

  if (a.rules.daily) {
    // older plans: warn at 70% of daily room used (once per day)
    const used = (a.dayStartBalance - a.equity) / (a.size * a.rules.daily)
    if (used >= 0.7 && !a.history.some((h) => h.event === 'daily-warning' && watDayKey(h.at) === today)) {
      a.history.push({ at: now, event: 'daily-warning' })
      await notify(a.user, 'risk', `Daily loss at ${Math.round(used * 100)}%`, `${a.code} has used ${Math.round(used * 100)}% of its daily loss room. It resets at 00:00 WAT.`)
    }
  } else {
    // trailing drawdown: warn once a day when equity is within 5% of the starting balance of the floor
    const room = (a.equity - f.max) / a.size
    if (room <= 0.05 && !a.history.some((h) => h.event === 'dd-warning' && watDayKey(h.at) === today)) {
      a.history.push({ at: now, event: 'dd-warning' })
      await notify(a.user, 'risk', `${a.code} is close to its drawdown floor`, `Equity is ₦${Math.round(a.equity - f.max).toLocaleString('en-NG')} above the 20% trailing floor (₦${Math.round(f.max).toLocaleString('en-NG')}). Touching it closes the account.`)
    }
  }

  const enoughDays = (a.tradingDays?.length || 0) >= (a.rules.minDays || 0)
  if (f.target && !hasOpen && a.balance + 0.005 >= f.target && enoughDays) {
    event = await advancePhase(a, now)
  }

  await a.save()
  const k = String(a._id)
  if (!lastSnap.has(k) || now - lastSnap.get(k) > 60_000) {
    lastSnap.set(k, now)
    await Snapshot.create({ account: a._id, at: now, balance: a.balance, equity: a.equity })
  }
  return { status: a.status, event }
}

async function advancePhase(a, now) {
  const user = await User.findById(a.user)
  const from = a.phase
  const passedTarget = a.rules?.target ?? null // the target just hit, before the rules switch to the next phase
  const next = a.model === 'two-step' && from === 'phase1' ? 'phase2' : 'funded'
  a.phase = next
  a.rules = rulesFor(a.market, a.model, next)
  a.balance = a.equity = a.highWater = a.dayStartBalance = a.size
  a.tradingDays = []
  a.bestDayProfit = 0
  a.history.push({ at: now, event: `passed ${from}`, note: `moved to ${next}` })
  if (next === 'funded') a.fundedAt = now
  // Forex: a new phase needs fresh MT5 credentials
  if (a.market === 'forex') { a.status = 'awaiting_link'; a.mt5 = { fxRate: a.mt5?.fxRate } }
  // Certificate of achievement for the step just passed (one per account and step, even if a sync repeats)
  const kind = next === 'funded' ? 'funded' : 'phase'
  const step = a.model === 'one-step' ? 'one-step' : from // 'phase1' | 'phase2' | 'one-step'
  const title = { phase1: 'Phase 1 Passed', phase2: 'Phase 2 Passed · Funded Trader', 'one-step': '1 Step Passed · Funded Trader' }[step] || (next === 'funded' ? 'Funded Trader' : 'Phase Passed')
  let cert = await Certificate.findOne({ account: a._id, 'meta.step': step }).select('code').lean()
  if (!cert) cert = await Certificate.create({ code: certCode(), user: a.user, account: a._id, kind, title, amount: a.size, displayName: displayName(user), meta: { model: a.model, market: a.market, step, accountCode: a.code, target: passedTarget } })
  await notify(a.user, 'phase', next === 'funded' ? `${a.code} is funded` : `${a.code} passed Phase 1`, `${next === 'funded' ? 'Congratulations, you are a Cera Funded trader. Your first payout opens 14 days from now once you are 10% in profit.' : `Phase 2 starts now with a target of ${Math.round((a.rules.target || 0.08) * 100)}%.`} Your certificate of achievement (${cert.code}) is in Certificates.`, { email: { kind: 'pass', priority: 1, badge: title, subject: next === 'funded' ? `You're funded: ${a.code} 🎉` : `${a.code} passed Phase 1 🎉`, title: next === 'funded' ? 'Congratulations, you are funded! 🎉' : 'You passed Phase 1! 🎉', body: next === 'funded' ? 'You passed your evaluation and you are now a Cera Funded trader. Your first payout opens 14 days from now once you are 10% in profit. Your funded MT5 login is on its way.' : `Phase 2 starts now with a target of ${Math.round((a.rules.target || 0.08) * 100)}%. Your new MT5 login for Phase 2 is on its way.`, details: [['Account', a.code], ['Challenge', `${{ 'two-step': '2 Step', 'one-step': '1 Step', instant: 'Instant' }[a.model] || a.model} · ₦${a.size.toLocaleString('en-NG')}`], ['Certificate', cert.code]], cta: 'Get my certificate', link: '/dashboard/certificates', note: 'Share your certificate: it has a QR code anyone can scan to check it is real.' } })
  return next === 'funded' ? 'funded' : 'phase2'
}
