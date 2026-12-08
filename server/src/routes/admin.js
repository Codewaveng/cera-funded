import { Router } from 'express'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { PromoCode } from '../models/index.js'
import { cleanCode, generateCode, resetBannerCache } from '../services/promos.js'
import { User, TradingAccount, Payout, Certificate, Purchase, Ticket, AccountGrant, KycFile, Position, Order, Fill, Snapshot, Notification, JournalNote } from '../models/index.js'
import { grantAccount } from '../services/provisioning.js'
import { alatpayTest } from '../services/alatpay.js'
import { setPro, removePro, teamStats, affiliateStats } from '../services/affiliates.js'
import { SIZES, DEFAULT_DETAILS, catalogView } from '../services/plans.js'
import { h, parse, bad, notFound, auth, adminOnly, certCode, displayName } from '../lib/http.js'
import { linkMt5, syncAccount, addSlots, recycleSlot, poolSummary, provider, bridge } from '../services/forex.js'
import { Mt5Slot } from '../models/index.js'
import { notify } from '../services/risk.js'
import { emailSettingsView, saveEmailSettings } from '../services/settings.js'
import { queueMail, siteUrl, mailStats, PRIORITY } from '../services/mailer.js'
import { paymentSettingsView, savePaymentSettings, saveCatalog, resetCatalog, catalogMeta, loadSettings, SettingModels } from '../services/settings.js'
import { paykassaTest } from '../services/paykassa.js'

const r = Router()
r.use(auth, adminOnly)

r.get('/overview', h(async (req, res) => {
  const [tickets, grants, affReview] = await Promise.all([Ticket.countDocuments({ status: 'open' }), AccountGrant.countDocuments({ status: 'pending' }), Payout.countDocuments({ status: 'review', kind: 'affiliate' })])
  const [users, active, breached, funded, review, revenue] = await Promise.all([
    User.countDocuments(), TradingAccount.countDocuments({ status: 'active' }), TradingAccount.countDocuments({ status: 'breached' }),
    TradingAccount.countDocuments({ phase: 'funded', status: 'active' }), Payout.countDocuments({ status: 'review' }),
    Purchase.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
  ])
  res.json({ users, active, breached, funded, payoutsInReview: review, affiliateWithdrawals: affReview, ticketsOpen: tickets, grantsPending: grants, revenue: revenue[0]?.total || 0 })
}))

// .lean() skips the model's toJSON, so drop password hashes and reset tokens explicitly
r.get('/users', h(async (req, res) => res.json({ users: await User.find().select('-passwordHash -resetToken -resetTokenExpires -__v').sort({ createdAt: -1 }).limit(200).lean() })))

r.post('/users/:id/kyc', h(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['approved', 'rejected']), note: z.string().optional() }), req.body)
  const u = await User.findById(req.params.id)
  if (!u) throw notFound()
  u.kyc = { ...u.kyc?.toObject?.(), status: d.status, note: d.note, reviewedAt: new Date() }
  await u.save()
  await notify(u._id, 'kyc', d.status === 'approved' ? 'KYC approved' : 'KYC needs another look', d.status === 'approved' ? 'Withdrawals are now unlocked.' : d.note || 'Please resubmit your documents.', { email: { kind: 'kyc', priority: 2, tone: d.status === 'approved' ? 'green' : 'amber', badge: d.status === 'approved' ? 'Verified' : 'Action needed', subject: d.status === 'approved' ? 'Your identity is verified' : 'Your KYC needs another look', title: d.status === 'approved' ? 'You are verified ✅' : 'Please resubmit your KYC', body: d.status === 'approved' ? 'Your identity check is approved. Withdrawals are now unlocked on all your funded accounts.' : `We could not approve your documents yet.${d.note ? `\n\nWhat to fix: ${d.note}` : ''}`, cta: d.status === 'approved' ? 'Go to payouts' : 'Resubmit KYC', link: d.status === 'approved' ? '/dashboard/payouts' : '/dashboard/kyc' } })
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

// Ops: the trader's demo refuses its login; retire it and give the account the next free demo of that size
r.post('/accounts/:code/replace-demo', h(async (req, res) => {
  const a = await TradingAccount.findOne({ code: req.params.code })
  if (!a) throw notFound()
  res.json({ account: await replaceDemo(a, req.user?.email) })
}))

r.get('/payouts', h(async (req, res) => res.json({ payouts: await Payout.find({ ...(req.query.status ? { status: req.query.status } : {}), ...(req.query.kind ? { kind: req.query.kind } : {}) }).populate('user', 'email firstName lastName').populate('account', 'code market size').sort({ createdAt: -1 }).lean() })))

r.post('/payouts/:ref/:action', h(async (req, res) => {
  const p = await Payout.findOne({ reference: req.params.ref })
  if (!p) throw notFound()
  const action = req.params.action
  const now = new Date()
  if (action === 'approve' && p.status === 'review' && p.kind === 'affiliate') {
    // commission withdrawal: no account or certificate, the amount is already reserved from the affiliate balance
    p.status = 'approved'
    p.timeline.push({ status: 'approved', at: now })
    await notify(p.user, 'payout', 'Commission withdrawal approved', `₦${p.amount.toLocaleString('en-NG')} is approved and will be sent shortly.`, { email: { kind: 'payout', priority: 1, badge: 'Commission approved', title: 'Commission withdrawal approved', details: [['Amount', `₦${p.amount.toLocaleString('en-NG')}`], ['Reference', p.reference]], body: 'Your commission withdrawal is approved and will be sent shortly.', cta: 'View withdrawals', link: '/dashboard/affiliate' } })
  } else if (action === 'approve' && p.status === 'review') {
    const a = await TradingAccount.findById(p.account)
    if (!a || a.status !== 'active') throw bad(`This account is ${a?.status || 'missing'}, so the payout cannot be approved`)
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
    await notify(p.user, 'payout', 'Payout approved', `₦${p.amount.toLocaleString('en-NG')} is approved. Certificate ${cert.code} is in your dashboard.`, { email: { kind: 'payout', priority: 1, badge: 'Payout approved', subject: `Payout approved: ₦${p.amount.toLocaleString('en-NG')} 💸`, title: 'Your payout is approved 💸', body: 'Your profit share passed review and is being sent now. Your payout certificate is ready to share.', details: [['Amount', `₦${p.amount.toLocaleString('en-NG')}`], ['Account', a.code], ['Certificate', cert.code]], cta: 'See my payout certificate', link: '/dashboard/certificates' } })
  } else if (action === 'paid' && p.status === 'approved') {
    p.status = 'paid'
    p.timeline.push({ status: 'paid', at: now, note: req.body?.note })
    await notify(p.user, 'payout', p.kind === 'affiliate' ? 'Commission sent' : 'Payout sent', `₦${p.amount.toLocaleString('en-NG')} is on its way to your ${p.method.type === 'bank' ? p.method.bankName : 'USDT wallet'}.`, { email: { kind: 'payout', priority: 1, badge: 'Money sent', title: p.kind === 'affiliate' ? 'Your commission is on its way' : 'Your payout is on its way 🎉', body: 'The transfer has been made. Bank transfers usually land within minutes; some banks take a few hours.', details: [['Amount', `₦${p.amount.toLocaleString('en-NG')}`], ['Sent to', p.method.type === 'bank' ? `${p.method.bankName}${p.method.accountNumber ? ` ••••${String(p.method.accountNumber).slice(-4)}` : ''}` : 'USDT wallet']], cta: 'View payouts', link: p.kind === 'affiliate' ? '/dashboard/affiliate' : '/dashboard/payouts' } })
  } else if (action === 'reject' && ['review', 'approved'].includes(p.status)) {
    p.status = 'rejected'
    p.timeline.push({ status: 'rejected', at: now, note: req.body?.note })
    await notify(p.user, 'payout', 'Payout rejected', req.body?.note || 'Please contact support for details.', { email: { kind: 'payout', priority: 1, tone: 'red', badge: 'Payout not approved', title: 'Your payout was not approved', body: req.body?.note ? `Reason: ${req.body.note}` : 'Please contact support for the details.', details: [['Amount', `₦${p.amount.toLocaleString('en-NG')}`]], cta: 'Contact support', link: '/dashboard/support' } })
  } else throw bad(`Cannot ${action} a payout that is ${p.status}`)
  await p.save()
  res.json({ payout: p })
}))

/* ---------- Payments: free-checkout switch and PayKassa keys ---------- */
r.get('/settings/payments', h(async (req, res) => res.json(paymentSettingsView())))
r.post('/settings/payments/test', h(async (req, res) => res.json(await paykassaTest())))
r.post('/settings/payments/alatpay-test', h(async (req, res) => res.json(await alatpayTest())))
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
    alatpay: z.object({ businessId: z.string().max(100).optional(), publicKey: z.string().max(300).optional(), secretKey: z.string().max(300).optional(), webhookSecret: z.string().max(300).optional(), clear: z.boolean().optional() }).optional(),
  }), req.body)
  const view = await savePaymentSettings(d, req.user.email)
  console.log(`[settings] payments updated by ${req.user.email}: free=${view.freeCheckout}, paykassa=${view.paykassa.sciId ? 'set' : 'off'}${view.paykassa.test ? ' (test)' : ''}, alatpay=${view.alatpay.live ? 'on' : 'off'}`)
  res.json(view)
}))

/* ---------- Roles: make someone an affiliate manager ---------- */
r.put('/users/:id/role', h(async (req, res) => {
  const d = parse(z.object({ role: z.enum(['trader', 'affiliate_manager']) }), req.body)
  const u = await User.findById(req.params.id)
  if (!u) throw notFound()
  if (u.role === 'admin') throw bad('Admins are set with ADMIN_EMAILS on the server')
  u.role = d.role
  if (d.role === 'affiliate_manager' && u.affiliate?.pro) u.affiliate = { pro: false }
  await u.save()
  if (d.role === 'trader') await User.updateMany({ 'affiliate.manager': u._id }, { $unset: { 'affiliate.manager': 1 } }) // their affiliates stay pro, now managed by the admin
  else await notify(u._id, 'system', 'You are an affiliate manager', 'Open Affiliate manager in your dashboard to add affiliates, give them custom links and track their results.')
  console.log(`[admin] ${req.user.email} set ${u.email} role=${d.role}`)
  res.json({ ok: true, role: u.role })
}))

/* ---------- Affiliates: every manager and pro affiliate, with performance ---------- */
r.get('/affiliates', h(async (req, res) => {
  const managers = await User.find({ role: 'affiliate_manager' }).select('firstName lastName email createdAt').lean()
  const pros = await User.find({ 'affiliate.pro': true })
  const all = await teamStats(pros)
  const name = Object.fromEntries(managers.map((m) => [String(m._id), `${m.firstName} ${m.lastName}`.trim()]))
  const rows = all.rows.map((r) => ({ ...r, managerName: r.manager ? name[String(r.manager)] || 'removed' : 'Admin' }))
  const mgr = managers.map((m) => {
    const mine = rows.filter((r) => String(r.manager) === String(m._id))
    const sum = (k) => mine.reduce((t, r) => t + (r[k] || 0), 0)
    return { id: m._id, name: name[String(m._id)], email: m.email, since: m.createdAt, affiliates: mine.length, signups: sum('signups'), buyers: sum('buyers'), revenue: sum('revenue'), commission: sum('earned') }
  })
  // best basic affiliates too, so the admin can spot who to promote
  const top = await Purchase.aggregate([{ $match: { status: 'paid', commission: { $gt: 0 } } }, { $group: { _id: '$affiliate', sales: { $sum: 1 }, revenue: { $sum: '$total' }, commission: { $sum: '$commission' } } }, { $sort: { revenue: -1 } }, { $limit: 20 }])
  const topUsers = await User.find({ _id: { $in: top.map((t) => t._id) } }).select('firstName lastName email affiliate.pro').lean()
  res.json({ managers: mgr, affiliates: rows, totals: all.totals, top: top.map((t) => { const u = topUsers.find((x) => String(x._id) === String(t._id)); return { id: t._id, name: u ? `${u.firstName} ${u.lastName}` : '—', email: u?.email, pro: Boolean(u?.affiliate?.pro), sales: t.sales, revenue: t.revenue, commission: t.commission } }) })
}))
r.get('/affiliates/:id', h(async (req, res) => {
  const u = await User.findById(req.params.id)
  if (!u) throw notFound()
  res.json({ affiliate: { id: u._id, name: `${u.firstName} ${u.lastName}`, email: u.email, pro: Boolean(u.affiliate?.pro) }, stats: await affiliateStats(u) })
}))
// Admin sets a pro affiliate directly: rate up to 50%, codes, and which manager (or none)
r.put('/affiliates/:id', h(async (req, res) => {
  const d = parse(z.object({ pro: z.boolean(), rate: z.number().min(0).max(50).optional(), codes: z.union([z.string(), z.array(z.string())]).optional(), manager: z.string().nullable().optional() }), req.body)
  const u = await User.findById(req.params.id)
  if (!u) throw notFound()
  if (!d.pro) { await removePro(u); return res.json({ ok: true }) }
  if (u.role !== 'trader') throw bad('Managers and admins cannot be affiliates')
  if (d.manager && !(await User.exists({ _id: d.manager, role: 'affiliate_manager' }))) throw bad('That manager does not exist')
  try { await setPro(u, { rate: d.rate, codes: d.codes, managerId: d.manager === undefined ? undefined : d.manager, by: req.user.email, maxRate: 50 }) } catch (e) { throw bad(e.message) }
  res.json({ ok: true, affiliate: u.affiliate })
}))

/* ---------- Add an account for a trader (no payment), and approve managers' requests ---------- */
const GrantIn = z.object({ email: z.string().email(), market: z.enum(['forex', 'crypto']).default('forex'), model: z.enum(['two-step', 'one-step']), size: z.number().int(), phase: z.enum(['phase1', 'phase2', 'funded']).optional(), note: z.string().max(500).optional() })
r.post('/accounts/grant', h(async (req, res) => {
  const d = parse(GrantIn, req.body)
  if (!SIZES.includes(d.size)) throw bad('Pick one of the account sizes')
  const u = await User.findOne({ email: d.email.toLowerCase() })
  if (!u) throw notFound('No Cera account with that email')
  const p = await grantAccount({ userId: u._id, market: d.market, model: d.model, size: d.size, phase: d.phase, note: d.note, by: req.user.email })
  console.log(`[admin] ${req.user.email} added ${p.account} (${d.model} ${d.size}${d.phase ? ` ${d.phase}` : ''}) for ${u.email}`)
  res.status(201).json({ account: await TradingAccount.findById(p.account).lean() })
}))
r.get('/grants', h(async (req, res) => res.json({ grants: await AccountGrant.find(req.query.status ? { status: req.query.status } : {}).populate('user', 'firstName lastName email').populate('requestedBy', 'firstName lastName email').populate('account', 'code').sort({ createdAt: -1 }).limit(200).lean() })))
r.post('/grants/:id/:action', h(async (req, res) => {
  const g = await AccountGrant.findOne({ _id: req.params.id, status: 'pending' })
  if (!g) throw bad('Request not found or already decided')
  if (req.params.action === 'approve') {
    // mark first, so a double click can't create two accounts
    const locked = await AccountGrant.findOneAndUpdate({ _id: g._id, status: 'pending' }, { $set: { status: 'approved', decidedBy: req.user.email, decidedAt: new Date() } }, { new: true })
    if (!locked) throw bad('Already decided')
    let p
    try { p = await grantAccount({ userId: g.user, market: g.market, model: g.model, size: g.size, phase: g.phase, note: `Requested by manager${g.note ? `: ${g.note}` : ''}`, by: req.user.email }) }
    catch (e) { await AccountGrant.updateOne({ _id: g._id }, { $set: { status: 'pending' }, $unset: { decidedBy: 1, decidedAt: 1 } }); throw bad(`Could not create the account: ${e.message}`) }
    locked.account = p.account
    await locked.save()
    await notify(g.requestedBy, 'account', 'Account request approved', `The ${g.model} ₦${g.size.toLocaleString('en-NG')} account you asked for was created.`)
  } else if (req.params.action === 'reject') {
    Object.assign(g, { status: 'rejected', reason: String(req.body?.reason || '').slice(0, 300), decidedBy: req.user.email, decidedAt: new Date() })
    await g.save()
    await notify(g.requestedBy, 'account', 'Account request not approved', g.reason || `The ${g.model} ₦${g.size.toLocaleString('en-NG')} request was not approved.`)
  } else throw bad('Unknown action')
  res.json({ ok: true })
}))

/* ---------- Support inbox ---------- */
r.get('/tickets', h(async (req, res) => res.json({ tickets: await Ticket.find(req.query.status ? { status: req.query.status } : {}).populate('user', 'firstName lastName email').sort({ updatedAt: -1 }).limit(200).lean() })))
r.post('/tickets/:id/reply', h(async (req, res) => {
  const d = parse(z.object({ message: z.string().min(1).max(5000), close: z.boolean().optional() }), req.body)
  const t = await Ticket.findById(req.params.id)
  if (!t) throw notFound()
  t.replies.push({ from: 'admin', by: req.user.email, body: d.message, at: new Date() })
  t.status = d.close ? 'closed' : 'answered'
  await t.save()
  if (t.user) await notify(t.user, 'system', `Support replied (${t.code})`, d.message.slice(0, 280))
  res.json({ ticket: t, delivered: Boolean(t.user) })
}))
r.post('/tickets/:id/status', h(async (req, res) => {
  const d = parse(z.object({ status: z.enum(['open', 'closed']) }), req.body)
  const t = await Ticket.findByIdAndUpdate(req.params.id, { $set: { status: d.status } }, { new: true })
  if (!t) throw notFound()
  res.json({ ticket: t })
}))

/* ---------- MT5 pool: Exness demos we open and hand out ---------- */
r.get('/mt5/pool', h(async (req, res) => res.json(await poolSummary())))
r.get('/mt5/health', h(async (req, res) => res.json(provider() === 'bridge' ? await bridge('/health') : { provider: provider() })))
const SlotIn = z.object({ login: z.coerce.string(), password: z.string().min(4), investorPassword: z.string().optional(), server: z.string().min(3), balanceUsd: z.coerce.number().optional(), currency: z.enum(['USD', 'NGN']).optional(), note: z.string().optional() })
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
/* ---------- Discount codes ---------- */
r.get('/promos', h(async (req, res) => res.json({ promos: await PromoCode.find().sort({ createdAt: -1 }).limit(300).lean() })))
const PromoIn = z.object({
  code: z.string().max(24).optional(), prefix: z.string().max(10).optional(), percent: z.number().int().min(1).max(95),
  maxUses: z.number().int().min(0).max(1_000_000).optional(), startsAt: z.string().optional().nullable(), expiresAt: z.string().optional().nullable(),
  banner: z.boolean().optional(), active: z.boolean().optional(), note: z.string().max(200).optional(),
})
const day = (s, end) => { if (!s) return null; const d = new Date(s); if (isNaN(d)) throw bad('Bad date'); if (end && /^\d{4}-\d{2}-\d{2}$/.test(s)) d.setHours(23, 59, 59, 999); return d }
r.post('/promos', h(async (req, res) => {
  const d = parse(PromoIn, req.body)
  const code = d.code ? cleanCode(d.code) : generateCode(d.prefix)
  if (code.length < 3) throw bad('Codes need at least 3 letters or numbers')
  if (await PromoCode.exists({ code })) throw bad(`${code} already exists`)
  if (await User.exists({ $or: [{ referralCode: code }, { 'affiliate.codes.code': code }] })) throw bad(`${code} is an affiliate code. Pick another.`)
  if (d.banner) await PromoCode.updateMany({ banner: true }, { $set: { banner: false } })
  const p = await PromoCode.create({ code, percent: d.percent, maxUses: d.maxUses || 0, startsAt: day(d.startsAt), expiresAt: day(d.expiresAt, true), banner: Boolean(d.banner), active: d.active ?? true, note: d.note, createdBy: req.user.email })
  resetBannerCache()
  res.status(201).json({ promo: p })
}))
r.put('/promos/:id', h(async (req, res) => {
  const d = parse(PromoIn.partial(), req.body)
  const p = await PromoCode.findById(req.params.id)
  if (!p) throw notFound()
  if (d.banner) await PromoCode.updateMany({ _id: { $ne: p._id }, banner: true }, { $set: { banner: false } })
  for (const k of ['percent', 'maxUses', 'banner', 'active', 'note']) if (d[k] !== undefined) p[k] = d[k]
  if (d.startsAt !== undefined) p.startsAt = day(d.startsAt)
  if (d.expiresAt !== undefined) p.expiresAt = day(d.expiresAt, true)
  await p.save(); resetBannerCache()
  res.json({ promo: p })
}))
r.delete('/promos/:id', h(async (req, res) => { await PromoCode.deleteOne({ _id: req.params.id }); resetBannerCache(); res.json({ ok: true }) }))

/* ---------- Email (Brevo) ---------- */
r.get('/settings/email', h(async (req, res) => res.json({ ...emailSettingsView(), stats: await mailStats() })))
r.put('/settings/email', h(async (req, res) => {
  const d = parse(z.object({ apiKey: z.string().max(200).optional(), senderEmail: z.union([z.literal(''), z.string().email()]).optional(), senderName: z.string().max(60).optional(), replyTo: z.union([z.literal(''), z.string().email()]).optional(), siteUrl: z.string().max(100).optional(), dailyLimit: z.number().int().min(10).max(1_000_000).optional(), clear: z.boolean().optional() }), req.body)
  const view = await saveEmailSettings(d, req.user.email)
  console.log(`[settings] email updated by ${req.user.email}: ${view.live ? 'on' : 'off'}`)
  res.json({ ...view, stats: await mailStats() })
}))
// sends a sample to the admin's own address
r.post('/settings/email/test', h(async (req, res) => {
  const out = await queueMail({ kind: 'test', priority: PRIORITY.critical, dedupeMinutes: 0, user: req.user._id, to: req.user.email, name: req.user.firstName, subject: 'Cera Funded test email',
    badge: 'Test', title: 'Email is working ✅', intro: `Hi ${req.user.firstName},`,
    body: 'This is a test from Admin > Email. Traders now get their emails: welcome and verification, password reset, payment confirmed, MT5 login, step passed with certificate, payouts and KYC.',
    details: [['Sent from', 'Admin > Email'], ['Counts toward today', 'Yes, 1 email']], cta: 'Open Cera Funded', link: siteUrl('/dashboard') })
  res.json(out.status === 'sent' ? { ok: true, message: `Sent to ${req.user.email}. Check the inbox (and spam the first time).` } : { ok: false, message: out.status === 'queued' ? `Held back: ${out.reason}. It goes out automatically when there is room.` : out.reason || 'Not sent' })
}))

/* ---------- KYC review ---------- */
r.get('/kyc', h(async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending'
  const users = await User.find({ 'kyc.status': status }).select('firstName lastName email phone createdAt kyc').sort({ 'kyc.submittedAt': -1 }).limit(200).lean()
  const counts = Object.fromEntries(await Promise.all(['pending', 'approved', 'rejected'].map(async (s) => [s, await User.countDocuments({ 'kyc.status': s })])))
  res.json({ users, counts })
}))
// a KYC document (image or PDF), for the admin's eyes only
r.get('/kyc/file/:id', h(async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw notFound()
  const f = await KycFile.findById(req.params.id).select('+data')
  if (!f?.data) throw notFound()
  res.set({ 'Content-Type': f.mime || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="${f.kind}${f.mime === 'application/pdf' ? '.pdf' : ''}"`, 'X-Content-Type-Options': 'nosniff' })
  res.send(f.data)
}))

/* ---------- Plans: sizes, prices and details on sale ---------- */
// stock = free Exness demos per size right now (real count, before the "keep selling" switch)
const realStock = async () => { const pool = await poolSummary(); return Object.fromEntries(SIZES.map((sz) => [sz, Object.values(pool.sizes).filter((x) => Math.abs(x.sizeNgn - sz) <= sz * 0.03).reduce((t, x) => t + x.free, 0)])) }
r.get('/plans', h(async (req, res) => res.json({ ...catalogView(), meta: catalogMeta(), defaults: DEFAULT_DETAILS, stock: await realStock() })))
const ModelIn = z.object({
  name: z.string().min(1).max(30), tag: z.string().max(40).optional().default(''), short: z.string().max(80).optional().default(''), blurb: z.string().max(400).optional().default(''),
  targets: z.array(z.number().min(1).max(100)).max(2), drawdown: z.number().min(1).max(100), split: z.number().min(1).max(100), leverage: z.number().int().min(1).max(2000),
  prices: z.record(z.string(), z.number().int().min(1).max(100_000_000)),
})
r.put('/plans', h(async (req, res) => {
  const d = parse(z.object({ sellWithoutDemo: z.boolean().optional(), sizes: z.array(z.number().int().min(1000).max(1_000_000_000)).min(1).max(20), models: z.object({ 'two-step': ModelIn, 'one-step': ModelIn, instant: ModelIn.optional() }) }), req.body)
  const need = { 'two-step': 2, 'one-step': 1 }
  if (!d.models.instant) d.models.instant = catalogView().models.instant // Instant is off sale; keep its stored values for old accounts
  for (const [k, n] of Object.entries(need)) {
    if (d.models[k].targets.length !== n) throw bad(`${d.models[k].name} needs ${n === 2 ? 'two profit targets (phase 1 and phase 2)' : n === 1 ? 'one profit target' : 'no profit target'}`)
    for (const s of d.sizes) if (!(d.models[k].prices[s] > 0)) throw bad(`Set a price for ${d.models[k].name} at ₦${s.toLocaleString('en-NG')}`)
  }
  for (const k of Object.keys(d.models)) d.models[k].prices = Object.fromEntries(d.sizes.map((s) => [s, d.models[k].prices[s]]))
  const view = await saveCatalog({ sizes: [...new Set(d.sizes)].sort((a, b) => a - b), models: d.models, sellWithoutDemo: Boolean(d.sellWithoutDemo) }, req.user.email)
  console.log(`[plans] updated by ${req.user.email}: sizes ${view.sizes.join(', ')}`)
  res.json({ ...view, meta: catalogMeta(), defaults: DEFAULT_DETAILS, stock: await realStock() })
}))
r.post('/plans/reset', h(async (req, res) => {
  const view = await resetCatalog()
  res.json({ ...view, meta: catalogMeta(), defaults: DEFAULT_DETAILS })
}))

/* ---------- Wipe: clear the site's data and start fresh (admins are kept so nobody is locked out) ---------- */
r.post('/wipe', h(async (req, res) => {
  const d = parse(z.object({ confirm: z.literal('WIPE EVERYTHING'), password: z.string().min(1), pool: z.boolean().optional(), settings: z.boolean().optional() }), req.body)
  const me = await User.findById(req.user._id).select('+passwordHash')
  if (!me || !(await bcrypt.compare(d.password, me.passwordHash))) throw bad('Wrong password')
  const admins = (await User.find({ role: 'admin' }).select('_id').lean()).map((u) => u._id)
  const out = {}
  const del = async (name, M, q = {}) => { out[name] = (await M.deleteMany(q)).deletedCount }
  await del('users', User, { role: { $ne: 'admin' } })
  for (const [name, M] of Object.entries({ purchases: Purchase, accounts: TradingAccount, positions: Position, orders: Order, fills: Fill, snapshots: Snapshot, payouts: Payout, certificates: Certificate, notifications: Notification, journal: JournalNote, tickets: Ticket, grants: AccountGrant, kycFiles: KycFile })) await del(name, M)
  // admins stay, with their own trading, affiliate and KYC history cleared
  await User.updateMany({ _id: { $in: admins } }, { $set: { kyc: { status: 'none' } }, $unset: { referredBy: 1, referredCode: 1, refClicks: 1 } })
  if (d.pool) await del('mt5Demos', Mt5Slot)
  else out.mt5DemosMarkedUsed = (await Mt5Slot.updateMany({ status: 'assigned' }, { $set: { status: 'used' }, $unset: { account: 1, assignedAt: 1 } })).modifiedCount
  if (d.settings) { for (const M of SettingModels()) await M.deleteMany({}); await loadSettings() }
  console.warn(`[wipe] site data wiped by ${req.user.email}: ${JSON.stringify(out)}${d.settings ? ' + settings' : ''}`)
  res.json({ ok: true, deleted: out })
}))

export default r
