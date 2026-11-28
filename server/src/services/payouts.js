// Payout policy for funded and instant accounts (Cera Prop model):
//   first payout: 14 calendar days after funding AND profit of at least 10% of the starting balance
//   after that: on demand, at most every 7 days
//   split: 80% to the trader, 90% once the account has 3 successful payouts; minimum ₦5,000; KYC first.
import { Payout, Position } from '../models/index.js'
import { PAYOUT } from './plans.js'

export async function payoutState(a, user) {
  const done = await Payout.countDocuments({ account: a._id, status: { $in: ['approved', 'paid'] } })
  const first = done === 0 && !a.lastPayoutAt
  const split = done >= PAYOUT.splitAfter ? PAYOUT.splitUp : (a.rules.split || PAYOUT.split)
  const since = (first ? a.fundedAt : a.lastPayoutAt) || a.createdAt
  const days = first ? PAYOUT.firstDays : PAYOUT.nextDays
  const opensAt = new Date(since.getTime() + days * 864e5)
  const gross = Math.max(0, Math.floor(a.balance - a.size))
  const share = Math.floor(gross * split)
  const profitPct = gross / a.size
  const open = a.market === 'crypto' ? await Position.countDocuments({ account: a._id }) : 0
  const inProgress = Boolean(await Payout.exists({ account: a._id, status: { $in: ['review', 'approved'] } }))
  const kyc = user.kyc?.status
  const checks = [
    { k: 'kyc', label: 'KYC verified', ok: kyc === 'approved', note: kyc === 'approved' ? 'Approved' : kyc === 'pending' ? 'In review' : 'Complete verification first' },
    { k: 'window', label: first ? '14 days since funding' : '7 days since last payout', ok: Date.now() >= opensAt.getTime(), note: Date.now() >= opensAt.getTime() ? 'Window open' : `Opens ${opensAt.toDateString()}` },
    ...(first ? [{ k: 'profit', label: 'At least 10% profit (first payout)', ok: profitPct >= PAYOUT.firstProfit, note: `${(profitPct * 100).toFixed(1)}% now` }] : []),
    { k: 'status', label: 'No rule breaches', ok: a.status === 'active', note: a.status === 'active' ? 'Above the 20% trailing floor' : `Account ${a.status}` },
    { k: 'flat', label: 'No open positions', ok: !open, note: open ? `${open} position(s) open` : 'All flat' },
    { k: 'single', label: 'No payout in progress', ok: !inProgress, note: inProgress ? 'One request at a time' : 'Ready' },
    { k: 'min', label: `At least ₦${PAYOUT.min.toLocaleString('en-NG')} available`, ok: share >= PAYOUT.min, note: `₦${share.toLocaleString('en-NG')} available` },
  ]
  return { first, split, done, opensAt, gross, share, checks, eligible: checks.every((c) => c.ok) }
}
