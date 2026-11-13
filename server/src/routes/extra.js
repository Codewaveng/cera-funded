import { Router } from 'express'
import bcrypt from 'bcryptjs'
import multer from 'multer'
import { mkdirSync } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, randomInt } from 'node:crypto'
import { z } from 'zod'
import { User, TradingAccount, Fill, Payout, Position, JournalNote, Ticket, Notification } from '../models/index.js'
import { config } from '../config.js'
import { h, parse, bad, notFound, auth, displayName } from '../lib/http.js'
import { deskAnalytics, globalTop } from '../services/analytics.js'
import { notify } from '../services/risk.js'

/* =================== public =================== */
export const publicExtra = Router()

publicExtra.get('/markets/top', (req, res) => res.json({ source: 'Hyperliquid 24h volume', markets: globalTop(6) }))

// Economic calendar: ForexFactory weekly feed (this week + next week), cached 30 minutes
const FF = ['https://nfs.faireconomy.media/ff_calendar_thisweek.json', 'https://nfs.faireconomy.media/ff_calendar_nextweek.json']
const CC = { USD: 'us', EUR: 'eu', GBP: 'gb', JPY: 'jp', AUD: 'au', CAD: 'ca', CHF: 'ch', NZD: 'nz', CNY: 'cn', NGN: 'ng' }
const MOVES = { USD: 'EURUSD, XAUUSD, BTC', EUR: 'EURUSD, EURGBP', GBP: 'GBPUSD, GBPJPY', JPY: 'USDJPY, GBPJPY', AUD: 'AUDUSD', CAD: 'USDCAD', CHF: 'USDCHF', NZD: 'NZDUSD', CNY: 'AUDUSD, copper', NGN: 'USDNGN' }
let calCache = { at: 0, events: [] }
publicExtra.get('/calendar', h(async (req, res) => {
  if (Date.now() - calCache.at > 30 * 60e3 || !calCache.events.length) {
    const lists = await Promise.all(FF.map((u) => fetch(u, { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : [])).catch(() => [])))
    const events = lists.flat().map((e) => ({
      title: e.title, currency: e.country, cc: CC[e.country] || null, at: e.date,
      impact: { High: 3, Medium: 2, Low: 1, Holiday: 0 }[e.impact] ?? 1, forecast: e.forecast || null, previous: e.previous || null, moves: MOVES[e.country] || e.country,
    })).sort((a, b) => new Date(a.at) - new Date(b.at))
    if (events.length) calCache = { at: Date.now(), events }
  }
  res.json({ source: 'ForexFactory', updatedAt: calCache.at, events: calCache.events })
}))

// Leaderboard: real accounts ranked by gain
publicExtra.get('/leaderboard', h(async (req, res) => {
  const since = req.query.period === 'all' ? new Date(0) : new Date(Date.now() - 31 * 864e5)
  const accts = await TradingAccount.find({ status: { $in: ['active', 'closed'] }, createdAt: { $gte: since } }).populate('user', 'firstName lastName country displayName settings').lean()
  const ids = accts.map((a) => a._id)
  const agg = await Fill.aggregate([
    { $match: { account: { $in: ids }, action: { $regex: '^Close' } } },
    { $group: { _id: '$account', trades: { $sum: 1 }, wins: { $sum: { $cond: [{ $gt: ['$realized', 0] }, 1, 0] } } } },
  ])
  const by = Object.fromEntries(agg.map((x) => [String(x._id), x]))
  const rows = accts
    .filter((a) => a.user && a.user.settings?.showOnLeaderboard !== false)
    .map((a) => {
      const f = by[String(a._id)] || { trades: 0, wins: 0 }
      const equity = a.equity ?? a.balance
      return { name: a.user.displayName || displayName(a.user), country: a.user.country, market: a.market, size: a.size, gain: +(((equity - a.size) / a.size) * 100).toFixed(2), profit: Math.round(equity - a.size), trades: f.trades, winRate: f.trades ? Math.round((f.wins / f.trades) * 100) : 0 }
    })
    .filter((r) => r.trades > 0 || r.gain !== 0)
    .sort((a, b) => (req.query.period === 'all' ? b.profit - a.profit : b.gain - a.gain))
    .slice(0, 50)
    .map((r, i) => ({ ...r, rank: i + 1 }))
  res.json({ rows })
}))

// Public payout feed: approved and paid payouts
publicExtra.get('/payouts/recent', h(async (req, res) => {
  const list = await Payout.find({ status: { $in: ['approved', 'paid'] } }).sort({ updatedAt: -1 }).limit(24).populate('user', 'firstName lastName country displayName').populate('account', 'model size market').lean()
  res.json({
    payouts: list.filter((p) => p.user && p.account).map((p) => ({
      name: p.user.displayName || displayName(p.user), country: p.user.country, amount: p.amount, market: p.account.market,
      plan: `${{ 'two-step': '2 Step', 'one-step': '1 Step', instant: 'Instant' }[p.account.model]} · ₦${p.account.size >= 1e6 ? `${p.account.size / 1e6}M` : `${p.account.size / 1e3}K`}`,
      date: p.updatedAt, certificate: p.certificate,
    })),
  })
}))

publicExtra.post('/contact', h(async (req, res) => {
  const d = parse(z.object({ name: z.string().min(2).max(80), email: z.string().email(), topic: z.string().max(60), accountCode: z.string().max(20).optional(), message: z.string().min(5).max(5000) }), req.body)
  const t = await Ticket.create({ ...d, code: `CS${randomInt(10000, 99999)}` })
  res.status(201).json({ ticket: t.code })
}))

/* =================== authenticated =================== */
export const traderExtra = Router()
traderExtra.use(auth)

traderExtra.get('/desk', h(async (req, res) => res.json({ ...(await deskAnalytics(req.user._id)), global: globalTop(6) })))

/* ---------- journal ---------- */
traderExtra.get('/journal', h(async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : new Date(Date.now() + 3600e3).toISOString().slice(0, 7)
  const start = new Date(`${month}-01T00:00:00+01:00`)
  const end = new Date(start); end.setMonth(end.getMonth() + 1)
  const ids = (await TradingAccount.find({ user: req.user._id }).select('_id code market')).map((a) => a._id)
  const fills = await Fill.find({ account: { $in: ids }, createdAt: { $gte: start, $lt: end } }).sort({ createdAt: -1 }).lean()
  const notes = await JournalNote.find({ user: req.user._id, fill: { $in: fills.map((f) => f._id) } }).lean()
  const noteBy = Object.fromEntries(notes.map((n) => [String(n.fill), n]))
  const days = {}
  for (const f of fills) { const k = new Date(new Date(f.createdAt).getTime() + 3600e3).toISOString().slice(0, 10); days[k] = (days[k] || 0) + (f.realized || 0) }
  const accts = await TradingAccount.find({ _id: { $in: ids } }).select('code').lean()
  const code = Object.fromEntries(accts.map((a) => [String(a._id), a.code]))
  res.json({
    month,
    days,
    entries: fills.filter((f) => f.action?.startsWith('Close')).map((f) => ({ ...f, account: code[String(f.account)], note: noteBy[String(f._id)]?.note || '', tags: noteBy[String(f._id)]?.tags || [] })),
  })
}))

traderExtra.put('/journal/:fillId', h(async (req, res) => {
  const d = parse(z.object({ note: z.string().max(2000).default(''), tags: z.array(z.string().trim().min(1).max(30)).max(8).default([]) }), req.body)
  const f = await Fill.findById(req.params.fillId)
  if (!f || !(await TradingAccount.exists({ _id: f.account, user: req.user._id }))) throw notFound('Trade not found')
  const n = await JournalNote.findOneAndUpdate({ fill: f._id }, { $set: { user: req.user._id, ...d } }, { upsert: true, new: true })
  res.json({ note: n })
}))

/* ---------- payouts eligibility ---------- */
traderExtra.get('/payouts/eligibility', h(async (req, res) => {
  const accts = await TradingAccount.find({ user: req.user._id, phase: 'funded' })
  const out = []
  for (const a of accts) {
    const since = a.lastPayoutAt || a.fundedAt || a.createdAt
    const days = a.model === 'instant' ? 7 : 14
    const opensAt = new Date(since.getTime() + days * 864e5)
    const gross = Math.max(0, a.balance - a.size)
    const share = Math.floor(gross * a.rules.split)
    const consistencyOk = !a.rules.consistency || !gross || a.bestDayProfit / gross <= a.rules.consistency
    const open = a.market === 'crypto' ? await Position.countDocuments({ account: a._id }) : 0
    const inProgress = await Payout.exists({ account: a._id, status: { $in: ['review', 'approved'] } })
    const checks = [
      { k: 'kyc', label: 'KYC verified', ok: req.user.kyc?.status === 'approved', note: req.user.kyc?.status === 'approved' ? 'Approved' : req.user.kyc?.status === 'pending' ? 'In review' : 'Complete verification first' },
      { k: 'window', label: `${days} days since last payout`, ok: Date.now() >= opensAt.getTime(), note: Date.now() >= opensAt.getTime() ? 'Window open' : `Opens ${opensAt.toDateString()}` },
      { k: 'consistency', label: 'Consistency rule', ok: consistencyOk, note: a.rules.consistency ? `Best day under ${a.rules.consistency * 100}% of profit` : 'Not required on this plan' },
      { k: 'status', label: 'No rule breaches', ok: a.status === 'active', note: a.status === 'active' ? 'Daily and max loss respected' : `Account ${a.status}` },
      { k: 'flat', label: 'No open positions', ok: !open, note: open ? `${open} position(s) open` : 'All flat' },
      { k: 'single', label: 'No payout in progress', ok: !inProgress, note: inProgress ? 'One request at a time' : 'Ready' },
      { k: 'min', label: 'At least ₦20,000 available', ok: share >= 20000, note: `₦${share.toLocaleString('en-NG')} available` },
    ]
    out.push({ code: a.code, market: a.market, platform: a.platform, size: a.size, split: a.rules.split, gross, share, opensAt, eligible: checks.every((c) => c.ok), checks })
  }
  res.json({ accounts: out, methods: req.user.payoutMethods })
}))

/* ---------- settings ---------- */
traderExtra.post('/me/password', h(async (req, res) => {
  const d = parse(z.object({ current: z.string().min(1), next: z.string().min(8).max(200) }), req.body)
  const u = await User.findById(req.user._id).select('+passwordHash')
  if (!(await bcrypt.compare(d.current, u.passwordHash))) throw bad('Current password is incorrect')
  u.passwordHash = await bcrypt.hash(d.next, 12)
  await u.save()
  await notify(u._id, 'system', 'Password changed', 'Your Cera password was changed. If this was not you, contact support right away.')
  res.json({ ok: true })
}))

traderExtra.patch('/me/settings', h(async (req, res) => {
  const d = parse(z.object({
    displayName: z.string().trim().min(2).max(30).optional(),
    showOnLeaderboard: z.boolean().optional(),
    alerts: z.object({ risk: z.boolean(), phase: z.boolean(), payout: z.boolean(), news: z.boolean() }).partial().optional(),
  }), req.body)
  if (d.displayName) req.user.displayName = d.displayName
  if (d.showOnLeaderboard != null) req.user.settings.showOnLeaderboard = d.showOnLeaderboard
  if (d.alerts) Object.assign(req.user.settings.alerts, d.alerts)
  await req.user.save()
  res.json({ user: req.user.toPublic() })
}))

traderExtra.post('/me/payout-methods/:id/default', h(async (req, res) => {
  if (!req.user.payoutMethods.id(req.params.id)) throw notFound()
  req.user.payoutMethods.forEach((m) => { m.isDefault = String(m._id) === req.params.id })
  await req.user.save()
  res.json({ methods: req.user.payoutMethods })
}))

traderExtra.delete('/me/payout-methods/:id', h(async (req, res) => {
  const m = req.user.payoutMethods.id(req.params.id)
  if (!m) throw notFound()
  m.deleteOne()
  if (req.user.payoutMethods.length && !req.user.payoutMethods.some((x) => x.isDefault)) req.user.payoutMethods[0].isDefault = true
  await req.user.save()
  res.json({ methods: req.user.payoutMethods })
}))

traderExtra.get('/notifications/unread', h(async (req, res) => res.json({ unread: await Notification.countDocuments({ user: req.user._id, read: false }) })))

/* ---------- KYC with document upload ---------- */
const UP = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads', 'kyc')
mkdirSync(UP, { recursive: true })
const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (req, file, cb) => cb(null, `${req.user._id}_${file.fieldname}_${randomBytes(6).toString('hex')}${extname(file.originalname).toLowerCase().slice(0, 6)}`) }),
  limits: { fileSize: 8 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(null, /^(image\/(jpeg|png|webp|heic)|application\/pdf)$/.test(file.mimetype)),
})
traderExtra.post('/me/kyc', upload.fields([{ name: 'front', maxCount: 1 }, { name: 'back', maxCount: 1 }, { name: 'selfie', maxCount: 1 }]), h(async (req, res) => {
  const d = parse(z.object({ docType: z.enum(['passport', 'nin', 'drivers_licence']), legalName: z.string().min(3), dob: z.string().min(8), nationality: z.string().min(2), address: z.string().min(5) }), req.body)
  const files = Object.entries(req.files || {}).flatMap(([kind, arr]) => arr.map((f) => ({ kind, path: f.filename, mime: f.mimetype, size: f.size })))
  if (!files.some((f) => f.kind === 'front')) throw bad('Upload the front of your ID')
  if (!files.some((f) => f.kind === 'selfie')) throw bad('Take or upload a selfie')
  req.user.kyc = { status: 'pending', ...d, files, submittedAt: new Date() }
  await req.user.save()
  await notify(req.user._id, 'kyc', 'KYC submitted', 'We are reviewing your documents. Most checks finish in under 10 minutes.')
  if (process.env.KYC_AUTO_APPROVE === 'true' && !config.isProd) {
    setTimeout(async () => {
      await User.updateOne({ _id: req.user._id, 'kyc.status': 'pending' }, { $set: { 'kyc.status': 'approved', 'kyc.reviewedAt': new Date() } })
      await notify(req.user._id, 'kyc', 'KYC approved', 'Your identity is verified. Withdrawals are now unlocked.')
    }, 5000)
  }
  res.json({ kyc: req.user.kyc })
}))
