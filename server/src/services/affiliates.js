// Affiliates.
//  Basic: every user has a referral code and earns DEFAULT_RATE % on what their referrals buy.
//  Pro: assigned by an affiliate manager (or admin). Own rate, custom codes, click tracking and full stats.
//  Affiliate managers look after a group of pro affiliates; the admin assigns managers and sees everything.
import { User, Purchase, Payout } from '../models/index.js'
import { DEFAULT_RATE } from './provisioning.js'
import { PAYOUT } from './plans.js'

const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,19}$/
export const MANAGER_MAX_RATE = 20 // highest rate a manager can give; the admin can go to 50
export const AFF_MIN_WITHDRAW = PAYOUT.min

const norm = (c) => String(c || '').trim().toUpperCase().replace(/^@/, '')
export const rateOf = (u) => (u?.affiliate?.pro && Number.isFinite(u.affiliate.rate) ? u.affiliate.rate : DEFAULT_RATE)
export const codesOf = (u) => [u.referralCode, ...((u.affiliate?.pro && u.affiliate.codes) || []).map((c) => c.code)].filter(Boolean)

/** A referral code: a user's own code, or a pro affiliate's custom code. */
export async function findReferrer(code) {
  const c = norm(code)
  if (!c) return null
  const u = await User.findOne({ $or: [{ referralCode: c }, { 'affiliate.pro': true, 'affiliate.codes.code': c }] })
  return u ? { user: u, code: c } : null
}

export async function recordClick(code) {
  const r = await findReferrer(code)
  if (!r) return false
  await User.updateOne({ _id: r.user._id }, { $inc: { [`refClicks.${r.code}`]: 1 } })
  return true
}

/** Check custom codes before saving them on a pro affiliate. */
export async function cleanCodes(userId, list) {
  const want = [...new Set((Array.isArray(list) ? list : String(list || '').split(/[\s,]+/)).map(norm).filter(Boolean))].slice(0, 10)
  for (const c of want) {
    if (!CODE_RE.test(c)) throw new Error(`Code "${c}": 3 to 20 letters, numbers, - or _`)
    const taken = await User.exists({ _id: { $ne: userId }, $or: [{ referralCode: c }, { 'affiliate.codes.code': c }] })
    if (taken) throw new Error(`Code "${c}" is already taken`)
  }
  return want
}

/** Commission money: earned on paid orders, minus withdrawals that are not rejected. */
export async function balanceOf(userId) {
  const [earned] = await Purchase.aggregate([{ $match: { affiliate: userId, status: 'paid', commission: { $gt: 0 } } }, { $group: { _id: null, t: { $sum: '$commission' } } }])
  const [out] = await Payout.aggregate([{ $match: { user: userId, kind: 'affiliate', status: { $ne: 'rejected' } } }, { $group: { _id: null, t: { $sum: '$amount' } } }])
  const [paid] = await Payout.aggregate([{ $match: { user: userId, kind: 'affiliate', status: 'paid' } }, { $group: { _id: null, t: { $sum: '$amount' } } }])
  const e = earned?.t || 0
  return { earned: e, withdrawn: out?.t || 0, paid: paid?.t || 0, available: Math.max(0, e - (out?.t || 0)) }
}

const mask = (e) => String(e || '').replace(/^(..).*(@.*)$/, '$1***$2')

/** Everything an affiliate dashboard (and their manager / the admin) sees about one affiliate. */
export async function affiliateStats(u, { withPeople = true } = {}) {
  const referred = await User.find({ referredBy: u._id }).select('_id email firstName createdAt referredCode').lean()
  const sales = await Purchase.find({ affiliate: u._id, status: 'paid', total: { $gt: 0 } }).sort({ paidAt: -1 }).lean()
  const bal = await balanceOf(u._id)
  const clicksMap = u.refClicks instanceof Map ? Object.fromEntries(u.refClicks) : (u.refClicks || {})
  const buyersSet = new Set(sales.map((s) => String(s.user)))
  const codes = codesOf(u).map((code, i) => {
    const ppl = referred.filter((r) => (r.referredCode || u.referralCode) === code)
    const ids = new Set(ppl.map((r) => String(r._id)))
    const theirSales = sales.filter((s) => ids.has(String(s.user)))
    const buyers = new Set(theirSales.map((s) => String(s.user))).size
    return { code, main: i === 0, clicks: clicksMap[code] || 0, signups: ppl.length, buyers, revenue: theirSales.reduce((t, s) => t + s.total, 0), commission: theirSales.reduce((t, s) => t + (s.commission || 0), 0), conversion: ppl.length ? Math.round((buyers / ppl.length) * 100) : 0 }
  })
  const daily = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5 + 3600e3).toISOString().slice(0, 10)
    daily.push({ day: d, value: sales.filter((s) => new Date(new Date(s.paidAt).getTime() + 3600e3).toISOString().slice(0, 10) === d).reduce((t, s) => t + (s.commission || 0), 0) })
  }
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0)
  const out = {
    pro: Boolean(u.affiliate?.pro), rate: rateOf(u), code: u.referralCode, codes,
    clicks: codes.reduce((t, c) => t + c.clicks, 0), signups: referred.length, buyers: buyersSet.size,
    salesCount: sales.length, revenue: sales.reduce((t, s) => t + s.total, 0),
    thisMonth: sales.filter((s) => new Date(s.paidAt) >= monthStart).reduce((t, s) => t + (s.commission || 0), 0),
    ...bal, daily,
  }
  if (withPeople) {
    out.sales = sales.slice(0, 100).map((s) => ({ plan: `${s.model} ₦${s.size.toLocaleString('en-NG')}`, total: s.total, commission: s.commission, date: s.paidAt, user: mask(referred.find((r) => String(r._id) === String(s.user))?.email || 'user@hidden') }))
    out.referrals = referred.slice().reverse().slice(0, 200).map((r) => {
      const mine = sales.filter((s) => String(s.user) === String(r._id))
      return { name: r.firstName, email: mask(r.email), joined: r.createdAt, code: r.referredCode || u.referralCode, orders: mine.length, revenue: mine.reduce((t, s) => t + s.total, 0), commission: mine.reduce((t, s) => t + (s.commission || 0), 0) }
    })
  }
  return out
}

/** Make someone a pro affiliate (or update one). Managers are capped at MANAGER_MAX_RATE; the admin at 50. */
export async function setPro(target, { rate, codes, managerId, by, maxRate = MANAGER_MAX_RATE }) {
  const r = rate == null || rate === '' ? (target.affiliate?.pro ? rateOf(target) : DEFAULT_RATE) : Number(rate)
  if (!Number.isFinite(r) || r < 0 || r > maxRate) throw new Error(`Commission must be 0 to ${maxRate}%`)
  const list = codes === undefined ? (target.affiliate?.codes || []).map((c) => c.code) : await cleanCodes(target._id, codes)
  const prev = target.affiliate?.codes || []
  target.affiliate = {
    pro: true,
    manager: managerId === undefined ? target.affiliate?.manager : managerId || undefined,
    rate: r,
    codes: list.map((c) => prev.find((p) => p.code === c) || { code: c, createdAt: new Date() }),
    assignedAt: target.affiliate?.pro ? target.affiliate.assignedAt : new Date(),
    assignedBy: target.affiliate?.pro ? target.affiliate.assignedBy : by,
  }
  await target.save()
  return target.affiliate
}

export async function removePro(target) {
  target.affiliate = { pro: false }
  await target.save()
}

/** Totals for a list of affiliates (manager and admin views). */
export async function teamStats(users) {
  const rows = []
  for (const u of users) {
    const st = await affiliateStats(u, { withPeople: false })
    rows.push({ id: u._id, name: `${u.firstName} ${u.lastName}`.trim(), email: u.email, rate: st.rate, codes: st.codes, clicks: st.clicks, signups: st.signups, buyers: st.buyers, sales: st.salesCount, revenue: st.revenue, earned: st.earned, available: st.available, thisMonth: st.thisMonth, assignedAt: u.affiliate?.assignedAt, manager: u.affiliate?.manager || null })
  }
  const sum = (k) => rows.reduce((t, r) => t + (r[k] || 0), 0)
  return { rows, totals: { affiliates: rows.length, clicks: sum('clicks'), signups: sum('signups'), buyers: sum('buyers'), sales: sum('sales'), revenue: sum('revenue'), commission: sum('earned') } }
}
