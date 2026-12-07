// Purchases -> trading accounts. Also Paystack (naira card / transfer) payments.
import { createHmac } from 'node:crypto'
import { Purchase, TradingAccount, User } from '../models/index.js'
import { config } from '../config.js'
import { accountCode, watDayKey, purchaseRef } from '../lib/http.js'
import { rulesFor, firstPhase } from './plans.js'
import { assignPending } from './forex.js'
import { notify } from './risk.js'
import { countUse } from './promos.js'

export const paystackLive = () => Boolean(config.paystack.secret)
export const DEFAULT_RATE = 10 // % commission for a basic affiliate

export async function paystackInit(purchase, email) {
  const r = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.paystack.secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ email, amount: Math.round(purchase.total * 100), currency: 'NGN', reference: purchase.reference, callback_url: config.paystack.callbackUrl, metadata: { purchaseId: String(purchase._id) } }),
  })
  const d = await r.json()
  if (!d.status) throw new Error(d.message || 'Paystack init failed')
  return d.data.authorization_url
}

export async function paystackVerify(reference) {
  const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${config.paystack.secret}` } })
  const d = await r.json()
  return d.status && d.data?.status === 'success' ? d.data : null
}

export const paystackSignatureOk = (raw, sig) => Boolean(config.paystack.secret) && createHmac('sha512', config.paystack.secret).update(raw).digest('hex') === sig

async function uniqueCode() {
  for (let i = 0; i < 10; i++) { const c = accountCode(); if (!(await TradingAccount.exists({ code: c }))) return c }
  throw new Error('Could not allocate account code')
}

/** Idempotently turn a paid purchase into a trading account. */
export async function fulfil(purchaseId, paidAmount) {
  const p = await Purchase.findOneAndUpdate({ _id: purchaseId, status: 'pending' }, { $set: { status: 'paid', paidAt: new Date() } }, { new: true })
  if (!p) return Purchase.findById(purchaseId)
  if (paidAmount != null && Math.round(paidAmount) < Math.round(p.total)) {
    await Purchase.updateOne({ _id: p._id }, { $set: { status: 'failed' } })
    throw new Error('Paid amount does not match the order total')
  }
  if (p.promoCode && p.total > 0) await countUse(p.promoCode)
  const user = await User.findById(p.user)
  const phase = p.grantPhase || firstPhase(p.model)
  const crypto = p.market === 'crypto'
  const acct = await TradingAccount.create({
    user: p.user, code: await uniqueCode(), market: p.market, model: p.model, size: p.size,
    platform: crypto ? 'Hyperliquid' : p.platform === 'cTrader' ? 'cTrader' : 'MT5',
    phase, status: crypto ? 'active' : 'provisioning', rules: rulesFor(p.market, p.model, phase),
    balance: p.size, equity: p.size, highWater: p.size, dayStartBalance: p.size, dayKey: watDayKey(),
    fundedAt: phase === 'funded' ? new Date() : undefined,
    history: [{ at: new Date(), event: p.provider === 'admin' ? 'added by admin' : 'created', note: `${p.reference}${p.grantedBy ? ` by ${p.grantedBy}` : ''}${p.note ? `: ${p.note}` : ''}` }],
  })
  p.account = acct._id
  if (user.referredBy && p.total > 0) {
    // commission at the referrer's own rate: 10% by default, or what their manager / admin set for a pro affiliate
    const ref = await User.findById(user.referredBy).select('affiliate').lean()
    const rate = ref?.affiliate?.pro && Number.isFinite(ref.affiliate.rate) ? ref.affiliate.rate : DEFAULT_RATE
    p.affiliate = user.referredBy; p.commission = Math.round(p.total * rate / 100)
  }
  await p.save()
  await notify(p.user, 'account', `${acct.code} is ready`, crypto ? 'Your Hyperliquid challenge is live. Open the terminal and start trading.' : 'Your Exness MT5 login is being set up. It appears on the account page in a moment.', crypto ? {} : { email: { kind: 'purchase', priority: 1, badge: p.provider === 'admin' ? 'Account added' : 'Payment confirmed', subject: p.provider === 'admin' ? `A new account was added for you: ${acct.code}` : `Payment confirmed: ${acct.code} is yours`, title: p.provider === 'admin' ? 'Your new account is ready' : 'Payment received, your challenge is on 🎯', body: 'We are setting up your Exness MT5 login now. You will get it by email and on your account page, usually within minutes.', details: [['Account', acct.code], ['Challenge', `${{ 'two-step': '2 Step', 'one-step': '1 Step', instant: 'Instant' }[p.model] || p.model} · ₦${p.size.toLocaleString('en-NG')}`], ['Amount paid', p.total ? `₦${p.total.toLocaleString('en-NG')}` : 'Free'], ['Order', p.reference]], cta: 'Open my account', link: `/dashboard/accounts/${acct.code}` } })

  if (!crypto && config.forexWorker) {
    // hand out a pooled Exness demo straight away; if none is free the sync loop retries every minute
    try { await assignPending() } catch (e) { await TradingAccount.updateOne({ _id: acct._id }, { $set: { 'mt5.lastError': e.message } }) }
  }
  return p
}

/** Admin: create an account for a trader without payment (optionally starting funded). */
export async function grantAccount({ userId, market = 'forex', model, size, phase, note, by }) {
  const p = await Purchase.create({
    user: userId, market, model, size, platform: market === 'crypto' ? 'Hyperliquid' : 'MT5', listPrice: 0, discount: 0,
    total: 0, test: true, provider: 'admin', reference: purchaseRef(), grantPhase: phase || undefined, grantedBy: by, note,
  })
  return fulfil(p._id, null)
}
