import { Router } from 'express'
import { z } from 'zod'
import { User, Purchase, TradingAccount, Fill, Snapshot, Payout, Certificate, Notification, Order, Position, Ticket } from '../models/index.js'
import { config } from '../config.js'
import { h, parse, bad, notFound, forbidden, auth, purchaseRef, payoutRef, displayName, requireVerified, VERIFIED_PATHS } from '../lib/http.js'
import { open } from '../lib/secret.js'
import { quote, MARKET_INFO, PAYOUT, MAX_ALLOCATION, TEST_SIZE } from '../services/plans.js'
import { promoFor } from '../services/promos.js'
import { payoutState } from '../services/payouts.js'
import { paystackLive, paystackInit, paystackVerify, fulfil } from '../services/provisioning.js'
import { paykassaLive, paykassaCreate, PAYKASSA_COINS, usdFor } from '../services/paykassa.js'
import { freeCheckout } from '../services/settings.js'
import { alatpayLive, createVirtualAccount, checkBankOrder, ACCOUNT_NAME } from '../services/alatpay.js'
import { affiliateStats, balanceOf, AFF_MIN_WITHDRAW } from '../services/affiliates.js'
import { randomInt } from 'node:crypto'
import { accountState, placeOrder, closePosition, closeAll } from '../services/crypto.js'
import { syncAccount, forexAvailability } from '../services/forex.js'
import { floors, notify } from '../services/risk.js'

const r = Router()
r.use(auth)
r.use(VERIFIED_PATHS, requireVerified)

const own = async (req, id) => {
  const a = await TradingAccount.findOne({ $or: [{ code: id }, ...(id.match(/^[a-f\d]{24}$/i) ? [{ _id: id }] : [])], user: req.user._id })
  if (!a) throw notFound('Account not found')
  return a
}

/* ---------- profile ---------- */
r.patch('/me', h(async (req, res) => {
  const d = parse(z.object({ firstName: z.string().min(1).optional(), lastName: z.string().min(1).optional(), phone: z.string().max(30).optional(), country: z.string().length(2).optional() }), req.body)
  Object.assign(req.user, d)
  await req.user.save()
  res.json({ user: req.user.toPublic() })
}))

r.post('/me/payout-methods', h(async (req, res) => {
  const d = parse(z.discriminatedUnion('type', [
    z.object({ type: z.literal('bank'), bankName: z.string().min(2), accountName: z.string().min(2), accountNumber: z.string().regex(/^\d{10}$/, 'NUBAN is 10 digits') }),
    z.object({ type: z.literal('usdt'), network: z.enum(['TRC20', 'ERC20', 'SOL']), address: z.string().min(20) }),
  ]), req.body)
  const m = d.type === 'bank' ? { type: 'bank', bankName: d.bankName, accountName: d.accountName, accountNumber: d.accountNumber, accountNumberLast4: d.accountNumber.slice(-4) } : { type: 'usdt', network: d.network, address: d.address }
  if (!req.user.payoutMethods.length) m.isDefault = true
  req.user.payoutMethods.push(m)
  await req.user.save()
  res.status(201).json({ methods: req.user.payoutMethods })
}))

r.post('/me/kyc', h(async (req, res) => {
  const d = parse(z.object({ docType: z.enum(['passport', 'nin', 'drivers_licence']), legalName: z.string().min(3), dob: z.string().min(8) }), req.body)
  req.user.kyc = { status: 'pending', docType: d.docType, submittedAt: new Date() }
  await req.user.save()
  await notify(req.user._id, 'kyc', 'KYC submitted', 'We are reviewing your documents. Most checks finish in under 10 minutes.')
  res.json({ kyc: req.user.kyc })
}))

/* ---------- checkout ---------- */
const Checkout = z.object({ market: z.enum(['forex', 'crypto']), model: z.enum(['two-step', 'one-step'], { errorMap: () => ({ message: 'Pick 2 Step or 1 Step' }) }), size: z.number().int(), platform: z.string().optional(), promoCode: z.string().optional(), test: z.boolean().optional(), coin: z.string().optional(), pay: z.enum(['naira', 'usdt']).optional() })

r.post('/checkout', h(async (req, res) => {
  const d = parse(Checkout, req.body)
  // every new challenge runs on MetaTrader 5; crypto challenges are no longer sold
  if (d.market !== 'forex') throw bad('New challenges run on MetaTrader 5 only')
  if (d.size === TEST_SIZE && req.user.role !== 'admin') throw bad('Pick one of the account sizes')
  const promo = d.promoCode ? await promoFor(d.promoCode, d.size) : null
  if (d.promoCode && !promo.rate && promo.reason) throw bad(promo.reason)
  const q = quote(d, promo)
  if (!q) throw bad('Unknown plan or size')
  if (d.market === 'crypto') d.platform = 'Hyperliquid'
  else if (!MARKET_INFO.forex.platforms.includes(d.platform || 'MT5')) throw bad('Forex challenges run on MetaTrader 5')
  // Max allocation: a trader's live accounts (incl. any still being set up) can't start above ₦10M combined.
  const live = await TradingAccount.find({ user: req.user._id, status: { $in: ['active', 'provisioning', 'awaiting_link'] } }).select('size').lean()
  const used = live.reduce((s, x) => s + x.size, 0)
  if (used + d.size > MAX_ALLOCATION) throw bad(`Maximum allocation is ₦${MAX_ALLOCATION.toLocaleString('en-NG')} per trader. You have ₦${used.toLocaleString('en-NG')} in live accounts, so you can add up to ₦${Math.max(0, MAX_ALLOCATION - used).toLocaleString('en-NG')}.`)
  // A forex challenge needs a free Exness demo of the right size; sold-out sizes can't be bought.
  if (d.market === 'forex' && !((await forexAvailability([d.size]))[d.size] > 0)) throw bad('That account size is sold out right now. Pick another size or check back soon.')
  // Free during launch (FREE_CHECKOUT) for everyone; otherwise only an admin's test order skips payment.
  const test = freeCheckout() || (Boolean(d.test) && req.user.role === 'admin')
  if (d.test && !test) throw forbidden('Test purchases are for admins only')
  const base = { user: req.user._id, market: d.market, model: d.model, size: d.size, platform: d.platform || 'MT5', listPrice: q.listPrice, discount: q.discount, promoCode: q.promoCode, reference: purchaseRef() }
  if (test) {
    const p = await Purchase.create({ ...base, total: 0, test: true, provider: 'dev' })
    return res.status(201).json({ purchase: p, devConfirm: `/api/checkout/${p.reference}/dev-confirm` })
  }
  // ALATPay: naira by bank transfer to a one-off account number shown on our own page. Picked unless the buyer chose USDT.
  if (alatpayLive() && !(d.pay === 'usdt' && paykassaLive())) {
    const p = await Purchase.create({ ...base, total: q.total, provider: 'alatpay' })
    let bank
    try { bank = await createVirtualAccount(p, req.user) }
    catch (e) { await Purchase.updateOne({ _id: p._id }, { $set: { status: 'failed' } }); console.error('[alatpay] virtual account', e.message); throw bad('Could not create your payment account. Please try again in a minute.') }
    await Purchase.updateOne({ _id: p._id }, { $set: { bank } })
    return res.status(201).json({ purchase: p, bank: bankView({ ...p.toObject(), bank }) })
  }
  // PayKassa: crypto (stablecoins), priced at the naira total converted at USD_NGN_RATE.
  if (paykassaLive()) {
    const coin = PAYKASSA_COINS[d.coin] ? d.coin : 'usdt_trc20'
    const p = await Purchase.create({ ...base, total: q.total, provider: 'paykassa', payCoin: coin, payCurrency: PAYKASSA_COINS[coin].currency, payAmount: usdFor(q.total) })
    let pay
    try { pay = await paykassaCreate(p, coin) }
    catch (e) { await Purchase.updateOne({ _id: p._id }, { $set: { status: 'failed' } }); console.error('[paykassa] create order', e.message); throw bad('Could not start the crypto payment. Please try again in a minute.') }
    const expires = new Date(Date.now() + 3600e3)
    await Purchase.updateOne({ _id: p._id }, { $set: { payAddress: pay.address, payTag: pay.tag, payTagName: pay.tagName, payInvoice: pay.invoice, payExpiresAt: expires } })
    return res.status(201).json({ purchase: p, pay: { ...pay, amount: p.payAmount, expiresAt: expires } })
  }
  if (paystackLive()) {
    const p = await Purchase.create({ ...base, total: q.total, provider: 'paystack' })
    return res.status(201).json({ purchase: p, payUrl: await paystackInit(p, req.user.email) })
  }
  if (config.isProd) throw bad('Payments are not switched on yet. Please check back soon.')
  const p = await Purchase.create({ ...base, total: q.total, provider: 'dev' })
  res.status(201).json({ purchase: p, devConfirm: `/api/checkout/${p.reference}/dev-confirm` })
}))

// The bank details the buyer sees. Only the account number, bank, name, amount and expiry go to the browser.
const bankView = (p) => p.bank?.accountNumber ? { accountNumber: p.bank.accountNumber, bankName: p.bank.bankName || 'Wema Bank', accountName: ACCOUNT_NAME, createdAt: p.createdAt, amount: p.total, expiresAt: p.bank.expiresAt, reference: p.reference } : null

// "I have sent the money": check with ALATPay now instead of waiting for the next poll.
r.post('/checkout/:ref/alatpay', h(async (req, res) => {
  const p = await Purchase.findOne({ reference: req.params.ref, user: req.user._id })
  if (!p || p.provider !== 'alatpay') throw notFound()
  // check: { result: 'paid' | 'not_received' | 'short' | 'rejected' | 'unreachable', received?, at }
  let check = { result: 'paid', at: new Date() }
  if (p.status === 'pending') {
    try { const out = await checkBankOrder(p, { force: true }); if (!out.ok) check = { result: out.code || 'not_received', received: out.received || 0, at: new Date() } }
    catch (e) { console.warn('[alatpay] status', e.message); check = { result: 'unreachable', at: new Date() } }
  }
  const done = await Purchase.findById(p._id)
  res.json({ purchase: done, check, account: done.account ? await TradingAccount.findById(done.account) : null })
}))

// Completes an order without payment: in local development, or an admin's test order on the live site.
r.post('/checkout/:ref/dev-confirm', h(async (req, res) => {
  const p = await Purchase.findOne({ reference: req.params.ref, user: req.user._id })
  if (!p) throw notFound()
  const freeOrder = p.test && p.total === 0 && (freeCheckout() || req.user.role === 'admin')
  if (!freeOrder && (config.isProd || paystackLive() || paykassaLive())) throw bad('Not available')
  const done = await fulfil(p._id, p.total)
  res.json({ purchase: done, account: await TradingAccount.findById(done.account) })
}))

r.get('/checkout/:ref', h(async (req, res) => {
  let p = await Purchase.findOne({ reference: req.params.ref, user: req.user._id })
  if (!p) throw notFound()
  if (p.status === 'pending' && p.provider === 'paystack' && paystackLive()) {
    const ok = await paystackVerify(p.reference)
    if (ok) p = await fulfil(p._id, ok.amount / 100)
  }
  // PayKassa orders are confirmed by PayKassa's notification; the page just polls this until it is paid.
  const coin = PAYKASSA_COINS[p.payCoin]
  const pay = p.provider === 'paykassa' && p.payAddress && coin ? { address: p.payAddress, tag: p.payTag || '', tagName: p.payTagName || '', amount: p.payAmount, currency: p.payCurrency, network: coin.network, label: coin.label, explorer: coin.explorer, expiresAt: p.payExpiresAt, received: p.payTx?.amount || 0 } : null
  if (p.status === 'pending' && p.provider === 'alatpay' && p.bank?.transactionId) {
    try { if ((await checkBankOrder(p)).ok) p = await Purchase.findById(p._id) } catch (e) { console.warn('[alatpay] status', e.message) }
  }
  const bank = p.provider === 'alatpay' && p.status === 'pending' ? { ...bankView(p), checkedAt: new Date() } : null
  res.json({ purchase: p, pay, bank, account: p.account ? await TradingAccount.findById(p.account) : null })
}))

/* ---------- accounts ---------- */
const view = async (a) => {
  const base = a.toObject()
  delete base.mt5?.tradePasswordSealed
  const f = floors(a)
  const out = { ...base, floors: f }
  if (a.market === 'crypto') {
    const st = await accountState(a)
    Object.assign(out, { equity: st.equity, unrealized: st.unrealized, available: st.available, usedMargin: st.usedMargin, openPositions: st.positions.length })
  }
  out.dailyUsed = a.rules.daily ? Math.max(0, (a.dayStartBalance - out.equity) / (a.size * a.rules.daily)) : 0 // no daily limit on current plans
  out.ddUsed = Math.max(0, Math.min(1, (Math.max(a.highWater, a.size) - out.equity) / (a.size * a.rules.maxLoss))) // share of the drawdown room used
  out.profit = out.equity - a.size
  return out
}

r.get('/accounts', h(async (req, res) => {
  const list = await TradingAccount.find({ user: req.user._id }).sort({ createdAt: -1 })
  res.json({ accounts: await Promise.all(list.map(view)) })
}))

r.get('/accounts/:id', h(async (req, res) => {
  const a = await own(req, req.params.id)
  const [snaps, fills] = await Promise.all([
    Snapshot.find({ account: a._id }).sort({ at: -1 }).limit(500).lean(),
    Fill.find({ account: a._id }).sort({ createdAt: -1 }).limit(50).lean(),
  ])
  res.json({ account: await view(a), equity: snaps.reverse(), fills })
}))

r.get('/accounts/:id/credentials', h(async (req, res) => {
  const a = await TradingAccount.findOne({ _id: (await own(req, req.params.id))._id }).select('+mt5.tradePasswordSealed')
  if (a.market !== 'forex') throw bad('Crypto accounts trade inside the Cera terminal')
  res.json({ login: a.mt5?.login, server: a.mt5?.server, password: open(a.mt5?.tradePasswordSealed) })
}))

r.post('/accounts/:id/sync', h(async (req, res) => {
  const a = await own(req, req.params.id)
  if (a.market === 'forex') await syncAccount(a)
  res.json({ account: await view(await TradingAccount.findById(a._id)) })
}))

/* ---------- crypto trading ---------- */
const OrderIn = z.object({
  coin: z.string().toUpperCase(),
  side: z.enum(['long', 'short']),
  type: z.enum(['market', 'limit', 'stop']),
  margin: z.number().positive(),
  lev: z.number().int().min(1).max(50),
  price: z.number().positive().optional(),
  tp: z.number().positive().optional(),
  sl: z.number().positive().optional(),
  reduceOnly: z.boolean().default(false),
  postOnly: z.boolean().default(false),
})

r.get('/accounts/:id/trading', h(async (req, res) => {
  const a = await own(req, req.params.id)
  const st = await accountState(a)
  const fills = await Fill.find({ account: a._id }).sort({ createdAt: -1 }).limit(40).lean()
  res.json({ account: await view(a), ...st, fills, rate: config.usdNgn })
}))

r.post('/accounts/:id/orders', h(async (req, res) => {
  const a = await own(req, req.params.id)
  const d = parse(OrderIn, req.body)
  if (d.type !== 'market' && !d.price) throw bad('Enter a price')
  res.status(201).json(await placeOrder(a, d))
}))

r.delete('/accounts/:id/orders/:orderId', h(async (req, res) => {
  const a = await own(req, req.params.id)
  const o = await Order.findOneAndUpdate({ _id: req.params.orderId, account: a._id, status: 'open' }, { $set: { status: 'cancelled' } })
  if (!o) throw notFound('Order not found')
  res.json({ ok: true })
}))

r.post('/accounts/:id/positions/:posId/close', h(async (req, res) => {
  const a = await own(req, req.params.id)
  if (!(await Position.exists({ _id: req.params.posId, account: a._id }))) throw notFound('Position not found')
  res.json(await closePosition(req.params.posId, 'Closed'))
}))

r.post('/accounts/:id/close-all', h(async (req, res) => {
  const a = await own(req, req.params.id)
  await closeAll(a, 'Closed all')
  res.json({ ok: true })
}))

r.patch('/accounts/:id/positions/:posId', h(async (req, res) => {
  const a = await own(req, req.params.id)
  const d = parse(z.object({ tp: z.number().positive().nullable().optional(), sl: z.number().positive().nullable().optional() }), req.body)
  const p = await Position.findOneAndUpdate({ _id: req.params.posId, account: a._id }, { $set: d }, { new: true })
  if (!p) throw notFound('Position not found')
  res.json({ position: p })
}))

/* ---------- payouts ---------- */
r.get('/payouts', h(async (req, res) => {
  res.json({ payouts: await Payout.find({ user: req.user._id }).sort({ createdAt: -1 }).lean() })
}))

r.post('/payouts', h(async (req, res) => {
  const d = parse(z.object({ account: z.string(), amount: z.number().int().min(PAYOUT.min), methodId: z.string() }), req.body)
  const a = await own(req, d.account)
  if (a.phase !== 'funded' || a.status !== 'active') throw bad('Payouts are for active funded accounts')
  const st = await payoutState(a, req.user)
  const failed = st.checks.find((c) => !c.ok && c.k !== 'min')
  if (failed) throw bad(`${failed.label}: ${failed.note}`)
  if (d.amount > st.share) throw bad(`You can withdraw up to ₦${st.share.toLocaleString('en-NG')} (${Math.round(st.split * 100)}% of your profit)`)
  const method = req.user.payoutMethods.id(d.methodId)
  if (!method) throw bad('Choose a payout method')
  const p = await Payout.create({ user: req.user._id, account: a._id, reference: payoutRef(), amount: d.amount, gross: Math.round(d.amount / st.split), method: method.toObject(), timeline: [{ status: 'review', at: new Date() }] })
  await notify(req.user._id, 'payout', 'Payout request received', `Your ₦${d.amount.toLocaleString('en-NG')} request on ${a.code} is in review. Typical review is under 24 hours.`)
  res.status(201).json({ payout: p })
}))

/* ---------- certificates, notifications, affiliate ---------- */
r.get('/certificates', h(async (req, res) => res.json({ certificates: await Certificate.find({ user: req.user._id }).sort({ createdAt: -1 }).lean() })))

r.get('/notifications', h(async (req, res) => res.json({ notifications: await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean() })))
r.post('/notifications/read', h(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, ...(req.body?.id ? { _id: req.body.id } : {}) }, { $set: { read: true } })
  res.json({ ok: true })
}))

r.get('/affiliate', h(async (req, res) => {
  const stats = await affiliateStats(req.user)
  const manager = req.user.affiliate?.manager ? await User.findById(req.user.affiliate.manager).select('firstName lastName email').lean() : null
  res.json({
    ...stats,
    link: `${config.clientOrigin}/signup?ref=${req.user.referralCode}`,
    origin: config.clientOrigin,
    manager: manager ? { name: displayName(manager), email: manager.email } : null,
    minWithdraw: AFF_MIN_WITHDRAW,
    kyc: req.user.kyc?.status || 'none',
    withdrawals: await Payout.find({ user: req.user._id, kind: 'affiliate' }).sort({ createdAt: -1 }).limit(50).lean(),
    methods: req.user.payoutMethods,
    earned: stats.earned,
  })
}))

// Withdraw commission: KYC first, at least the minimum, one request at a time; the admin approves and pays it.
r.post('/affiliate/withdraw', h(async (req, res) => {
  const d = parse(z.object({ amount: z.number().int().min(AFF_MIN_WITHDRAW), methodId: z.string() }), req.body)
  if (req.user.kyc?.status !== 'approved') throw bad('Verify your identity (KYC) before withdrawing commission')
  if (await Payout.exists({ user: req.user._id, kind: 'affiliate', status: { $in: ['review', 'approved'] } })) throw bad('You already have a commission withdrawal in progress')
  const { available } = await balanceOf(req.user._id)
  if (d.amount > available) throw bad(`You can withdraw up to ₦${available.toLocaleString('en-NG')}`)
  const method = req.user.payoutMethods.id(d.methodId)
  if (!method) throw bad('Choose a payout method')
  const p = await Payout.create({ user: req.user._id, kind: 'affiliate', reference: payoutRef(), amount: d.amount, gross: d.amount, method: method.toObject(), timeline: [{ status: 'review', at: new Date() }] })
  await notify(req.user._id, 'payout', 'Commission withdrawal received', `Your ₦${d.amount.toLocaleString('en-NG')} commission withdrawal is in review.`)
  res.status(201).json({ payout: p })
}))

/* ---------- support tickets ---------- */
r.get('/tickets', h(async (req, res) => res.json({ tickets: await Ticket.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50).lean() })))
r.post('/tickets', h(async (req, res) => {
  const d = parse(z.object({ topic: z.string().min(2).max(60), accountCode: z.string().max(20).optional(), message: z.string().min(5).max(5000) }), req.body)
  if (await Ticket.countDocuments({ user: req.user._id, createdAt: { $gte: new Date(Date.now() - 3600e3) } }) >= 5) throw bad('Too many messages in an hour. We will get back to you on the ones you sent.')
  const t = await Ticket.create({ ...d, user: req.user._id, name: displayName(req.user), email: req.user.email, code: `CS${randomInt(10000, 99999)}` })
  res.status(201).json({ ticket: t })
}))
r.post('/tickets/:id/reply', h(async (req, res) => {
  const d = parse(z.object({ message: z.string().min(1).max(5000) }), req.body)
  const t = await Ticket.findOne({ _id: req.params.id, user: req.user._id })
  if (!t) throw notFound()
  t.replies.push({ from: 'user', by: req.user.email, body: d.message, at: new Date() })
  t.status = 'open'
  await t.save()
  res.json({ ticket: t })
}))

export default r
