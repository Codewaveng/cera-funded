// Purchases -> trading accounts. Also Paystack (naira card / transfer) payments.
import { createHmac } from 'node:crypto'
import { Purchase, TradingAccount, User } from '../models/index.js'
import { config } from '../config.js'
import { accountCode, watDayKey } from '../lib/http.js'
import { rulesFor, firstPhase } from './plans.js'
import { assignPending } from './forex.js'
import { notify } from './risk.js'

export const paystackLive = () => Boolean(config.paystack.secret)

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
  const user = await User.findById(p.user)
  const phase = firstPhase(p.model)
  const crypto = p.market === 'crypto'
  const acct = await TradingAccount.create({
    user: p.user, code: await uniqueCode(), market: p.market, model: p.model, size: p.size,
    platform: crypto ? 'Hyperliquid' : p.platform === 'cTrader' ? 'cTrader' : 'MT5',
    phase, status: crypto ? 'active' : 'provisioning', rules: rulesFor(p.market, p.model, phase),
    balance: p.size, equity: p.size, highWater: p.size, dayStartBalance: p.size, dayKey: watDayKey(),
    fundedAt: phase === 'funded' ? new Date() : undefined,
    history: [{ at: new Date(), event: 'created', note: `${p.reference}` }],
  })
  p.account = acct._id
  if (user.referredBy) { p.affiliate = user.referredBy; p.commission = Math.round(p.total * 0.1) }
  await p.save()
  await notify(p.user, 'account', `${acct.code} is ready`, crypto ? 'Your Hyperliquid challenge is live. Open the terminal and start trading.' : 'Your Exness MT5 login is being set up. It appears on the account page in a moment.')

  if (!crypto && config.forexWorker) {
    // hand out a pooled Exness demo straight away; if none is free the sync loop retries every minute
    try { await assignPending() } catch (e) { await TradingAccount.updateOne({ _id: acct._id }, { $set: { 'mt5.lastError': e.message } }) }
  }
  return p
}
