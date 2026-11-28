import { Router } from 'express'
import { z } from 'zod'
import { User, TradingAccount, Payout, Certificate, Purchase } from '../models/index.js'
import { h, parse, bad, notFound, auth, adminOnly, certCode, displayName } from '../lib/http.js'
import { linkMt5, syncAccount, addSlots, recycleSlot, poolSummary, provider, bridge } from '../services/forex.js'
import { Mt5Slot } from '../models/index.js'
import { notify } from '../services/risk.js'
import { paymentSettingsView, savePaymentSettings } from '../services/settings.js'
import { paykassaTest } from '../services/paykassa.js'

const r = Router()
r.use(auth, adminOnly)

r.get('/overview', h(async (req, res) => {
  const [users, active, breached, funded, review, revenue] = await Promise.all([
    User.countDocuments(), TradingAccount.countDocuments({ status: 'active' }), TradingAccount.countDocuments({ status: 'breached' }),
    TradingAccount.countDocuments({ phase: 'funded', status: 'active' }), Payout.countDocuments({ status: 'review' }),
    Purchase.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
  ])
  res.json({ users, active, breached, funded, payoutsInReview: review, revenue: revenue[0]?.total || 0 })
}))

// .lean() skips the model's toJSON, so drop password hashes and reset tokens explicitly
r.get('/users', h(async (req, res) => res.json({ users: await User.find().select('-passwordHash -resetToken -resetTokenExpires -__v').sort({ createdAt: -1 }).limit(200).lean() })))

r.post('/users/:id/kyc', h(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['approved', 'rejected']), note: z.string().optional() }), req.body)
  const u = await User.findById(req.params.id)
  if (!u) throw notFound()
  u.kyc = { ...u.kyc?.toObject?.(), status: d.status, note: d.note, reviewedAt: new Date() }
  await u.save()
  await notify(u._id, 'kyc', d.status === 'approved' ? 'KYC approved' : 'KYC needs another look', d.status === 'approved' ? 'Withdrawals are now unlocked.' : d.note || 'Please resubmit your documents.')
  res.json({ kyc: u.kyc })
}))

r.get('/accounts', h(async (req, res) => {
  const q = {}
  if (req.query.status) q.status = req.query.status
  if (req.query.market) q.market = req.query.market
  res.json({ accounts: await TradingAccount.find(q).populate('user', 'email firstName lastName').sort({ createdAt: -1 }).limit(300).lean() })
}))

// Ops: attach an Exness demo you created by hand to a trader's forex account
r.post('/accounts/:code/link-mt5', h(async (req, res) => {
  const a = await TradingAccount.findOne({ code: req.params.code })
  if (!a) throw notFound()
  const d = parse(z.object({ login: z.string(), password: z.string().min(4), investorPassword: z.string().optional(), server: z.string() }), req.body)
  await linkMt5(a, d)
  res.json({ account: await syncAccount(a) })
}))

r.get('/payouts', h(async (req, res) => res.json({ payouts: await Payout.find(req.query.status ? { status: req.query.status } : {}).populate('user', 'email firstName lastName').populate('account', 'code market size').sort({ createdAt: -1 }).lean() })))

r.post('/payouts/:ref/:action', h(async (req, res) => {
  const p = await Payout.findOne({ reference: req.params.ref })
  if (!p) throw notFound()
  const action = req.params.action
  const now = new Date()
  if (action === 'approve' && p.status === 'review') {
    const a = await TradingAccount.findById(p.account)
    const u = await User.findById(p.user)
    // reset profit: the gross withdrawn comes off the balance
    a.balance -= p.gross
    a.equity -= p.gross
    a.highWater = Math.max(a.size, a.balance)
    a.dayStartBalance = Math.min(a.dayStartBalance, a.balance)
    a.lastPayoutAt = now
    a.paidOut += p.amount
    await a.save()
    const cert = await Certificate.create({ code: certCode(), user: p.user, account: p.account, kind: 'payout', title: 'Payout', amount: p.amount, displayName: u.displayName || displayName(u), meta: { market: a.market, model: a.model, size: a.size } })
    p.status = 'approved'
    p.certificate = cert.code
    p.timeline.push({ status: 'approved', at: now })
    await notify(p.user, 'payout', 'Payout approved', `₦${p.amount.toLocaleString('en-NG')} is approved. Certificate ${cert.code} is in your dashboard.`)
  } else if (action === 'paid' && p.status === 'approved') {
    p.status = 'paid'
    p.timeline.push({ status: 'paid', at: now, note: req.body?.note })
    await notify(p.user, 'payout', 'Payout sent', `₦${p.amount.toLocaleString('en-NG')} is on its way to your ${p.method.type === 'bank' ? p.method.bankName : 'USDT wallet'}.`)
  } else if (action === 'reject' && ['review', 'approved'].includes(p.status)) {
    p.status = 'rejected'
    p.timeline.push({ status: 'rejected', at: now, note: req.body?.note })
    await notify(p.user, 'payout', 'Payout rejected', req.body?.note || 'Please contact support for details.')
  } else throw bad(`Cannot ${action} a payout that is ${p.status}`)
  await p.save()
  res.json({ payout: p })
}))

/* ---------- Payments: free-checkout switch and PayKassa keys ---------- */
r.get('/settings/payments', h(async (req, res) => res.json(paymentSettingsView())))
r.post('/settings/payments/test', h(async (req, res) => res.json(await paykassaTest())))
// The public IP this server uses for outgoing calls (what PayKassa sees), for PayKassa's "allowed IP addresses".
r.get('/settings/outbound-ip', h(async (req, res) => {
  const ask = async (url, pick) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(6000) }); return pick(await r.text()) } catch { return null } }
  const ips = [...new Set((await Promise.all([
    ask('https://api.ipify.org?format=json', (t) => JSON.parse(t).ip),
    ask('https://api64.ipify.org?format=json', (t) => JSON.parse(t).ip),
    ask('https://icanhazip.com', (t) => t.trim()),
  ])).filter((ip) => ip && /^[0-9a-f.:]+$/i.test(ip)))]
  res.json({ ips, onRender: Boolean(process.env.RENDER), checkedAt: new Date() })
}))
r.put('/settings/payments', h(async (req, res) => {
  const d = parse(z.object({
    freeCheckout: z.boolean().nullable().optional(), sciId: z.string().max(100).optional(), sciKey: z.string().max(300).optional(),
    test: z.boolean().optional(), clearKey: z.boolean().optional(),
  }), req.body)
  const view = await savePaymentSettings(d, req.user.email)
  console.log(`[settings] payments updated by ${req.user.email}: free=${view.freeCheckout}, paykassa=${view.paykassa.sciId ? 'set' : 'off'}${view.paykassa.test ? ' (test)' : ''}`)
  res.json(view)
}))

/* ---------- MT5 pool: Exness demos we open and hand out ---------- */
r.get('/mt5/pool', h(async (req, res) => res.json(await poolSummary())))
r.get('/mt5/health', h(async (req, res) => res.json(provider() === 'bridge' ? await bridge('/health') : { provider: provider() })))
const SlotIn = z.object({ login: z.coerce.string(), password: z.string().min(4), investorPassword: z.string().optional(), server: z.string().min(3), balanceUsd: z.coerce.number().optional(), note: z.string().optional() })
r.post('/mt5/slots', h(async (req, res) => {
  const d = parse(z.object({ slots: z.array(SlotIn).min(1).max(200) }), req.body)
  res.json({ results: await addSlots(d.slots), pool: await poolSummary() })
}))
r.post('/mt5/slots/:id/recycle', h(async (req, res) => res.json({ slot: await recycleSlot(req.params.id) })))
r.post('/mt5/slots/:id/retire', h(async (req, res) => {
  const s = await Mt5Slot.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'assigned' } }, { $set: { status: 'broken', note: req.body?.note || 'retired' } }, { new: true })
  if (!s) throw bad('Slot not found or still assigned')
  res.json({ slot: s })
}))
export default r
