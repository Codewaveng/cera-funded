// ALATPay (Wema Bank) naira payments.
//  - The buyer pays by bank transfer to a one-off virtual account we create for the order and show on our own page
//      POST /bank-transfer/api/v1/bankTransfer/virtualAccount   (valid 24 hours)
//      GET  /bank-transfer/api/v1/bankTransfer/transactions/{transactionId}   (status)
//    The money settles to the business's ALATPay account. No ALATPay popup.
//  - We never trust the browser: every payment is looked up on ALATPay's API with the secret key
//      GET https://apibox.alatpay.ng/alatpaytransaction/api/v1/transactions/{transactionId}
//      header Ocp-Apim-Subscription-Key: <secret key>
//    and must be completed, in NGN, for our business, for at least the order total, and used only once.
//  - ALATPay also POSTs a webhook to /api/webhooks/alatpay, signed with x-signature = base64(HMAC-SHA256(body, webhook secret)).
// Keys are entered in Admin > Payments (services/settings.js).
import { createHmac, timingSafeEqual } from 'node:crypto'
import { Purchase, User } from '../models/index.js'
import { alatpayCreds, alatpayLive } from './settings.js'
import { fulfil } from './provisioning.js'

const API = (process.env.ALATPAY_API_URL || 'https://apibox.alatpay.ng').replace(/\/$/, '')
export { alatpayLive }

// ALATPay answers in PascalCase, sometimes wrapped in { Value: { Data } }; read fields in any case.
const pick = (o, ...names) => {
  if (!o || typeof o !== 'object') return undefined
  const keys = Object.keys(o)
  for (const n of names) { const k = keys.find((x) => x.toLowerCase() === n.toLowerCase()); if (k && o[k] != null) return o[k] }
  return undefined
}
export function txData(body) {
  let d = body
  for (let i = 0; i < 3 && d && typeof d === 'object'; i++) {
    const inner = pick(d, 'Value') || pick(d, 'Data')
    if (!inner || typeof inner !== 'object' || pick(d, 'Amount') != null) break
    d = inner
  }
  if (!d || typeof d !== 'object') return null
  const customer = pick(d, 'Customer') || pick(pick(d, 'VirtualAccount') || {}, 'Customer') || {}
  let meta = pick(customer, 'Metadata') ?? pick(d, 'Metadata')
  if (typeof meta === 'string') { try { meta = JSON.parse(meta) } catch { meta = { raw: meta } } }
  return {
    id: String(pick(d, 'Id') || pick(customer, 'TransactionId') || ''),
    status: String(pick(d, 'Status') || '').toLowerCase(),
    amount: Number(pick(d, 'AmountSent')) > 0 ? Number(pick(d, 'AmountSent')) : Number(pick(d, 'Amount')) || 0,
    currency: String(pick(d, 'Currency') || '').toUpperCase(),
    businessId: String(pick(d, 'BusinessId') || ''),
    orderId: pick(d, 'OrderId') ? String(pick(d, 'OrderId')) : '',
    email: String(pick(customer, 'Email') || '').toLowerCase(),
    channel: pick(d, 'Channel') || '',
    meta: meta && typeof meta === 'object' ? meta : {},
  }
}

async function call(path, payload) {
  const c = alatpayCreds()
  let r
  const init = { headers: { 'Ocp-Apim-Subscription-Key': c.secretKey, accept: 'application/json' }, signal: AbortSignal.timeout(20000) }
  if (payload) Object.assign(init, { method: "POST", body: JSON.stringify(payload), headers: { ...init.headers, 'content-type': 'application/json' } })
  try { r = await fetch(`${API}${path}`, init) }
  catch (e) { throw new Error(`Could not reach ALATPay: ${e.message}`) }
  const body = await r.json().catch(() => null)
  if (r.status === 401) throw new Error('ALATPay refused the secret key (401). Check the Secret Key in Admin > Payments.')
  if (!r.ok) throw new Error(`ALATPay answered HTTP ${r.status}${body?.message || body?.Message ? `: ${body.message || body.Message}` : ''}`)
  return body
}

/** Look a transaction up on ALATPay itself. */
export async function lookup(transactionId) {
  if (!/^[A-Za-z0-9-]{6,80}$/.test(String(transactionId || ''))) throw new Error('Bad transaction id')
  const t = txData(await call(`/alatpaytransaction/api/v1/transactions/${encodeURIComponent(transactionId)}`))
  if (!t || !t.id) throw new Error('ALATPay returned no transaction')
  return t
}

const OK_STATUS = new Set(['completed', 'successful', 'success', 'paid'])

/** Check a looked-up transaction against an order and, when it matches, create the account. */
export async function settle(purchase, t) {
  const c = alatpayCreds()
  if (!OK_STATUS.has(t.status)) return { ok: false, reason: `payment is ${t.status || 'not complete'}` }
  if (t.currency && t.currency !== 'NGN') return { ok: false, reason: `paid in ${t.currency}, not NGN` }
  if (c.businessId && t.businessId && t.businessId.toLowerCase() !== c.businessId.toLowerCase()) return { ok: false, reason: 'payment belongs to another business' }
  if (t.amount + 1 < purchase.total) return { ok: false, reason: `paid ₦${t.amount}, order is ₦${purchase.total}` }
  // our order reference travels as the OrderId and in the metadata; ALATPay's own OrderId is only ours if it looks like one
  const ref = t.meta?.reference || t.meta?.orderRef || (/^CFP/.test(t.orderId) ? t.orderId : '')
  if (ref && ref !== purchase.reference) return { ok: false, reason: 'payment is for another order' }
  if (!ref && t.email) {
    const u = await User.findById(purchase.user).select('email').lean()
    if (u && t.email !== u.email.toLowerCase()) return { ok: false, reason: 'payment was made with a different email' }
  }
  // one ALATPay transaction can pay for one order only
  const used = await Purchase.findOne({ 'payTx.transaction': t.id, _id: { $ne: purchase._id } }).select('_id').lean()
  if (used) return { ok: false, reason: 'this payment was already used for another order' }
  try { await Purchase.updateOne({ _id: purchase._id }, { $set: { payTx: { transaction: t.id, amount: t.amount, currency: t.currency || 'NGN', system: `alatpay:${t.channel}`, at: new Date() } } }) }
  catch (e) { if (e.code === 11000) return { ok: false, reason: 'this payment was already used for another order' }; throw e }
  if (purchase.status === 'pending') await fulfil(purchase._id, null)
  return { ok: true }
}

export const ACCOUNT_NAME = 'Alphapay Dynamics Bizz Limited'
export const PAY_WINDOW_MS = 30 * 60e3
const BANKS = { '035': 'Wema Bank', '058': 'GTBank', '044': 'Access Bank', '232': 'Sterling Bank', '057': 'Zenith Bank', '011': 'First Bank', '033': 'UBA' }

/** Create the order's own bank account number. The buyer transfers the exact amount to it from any Nigerian bank. */
export async function createVirtualAccount(purchase, user) {
  const c = alatpayCreds()
  const body = await call('/bank-transfer/api/v1/bankTransfer/virtualAccount', {
    businessId: c.businessId, amount: purchase.total, currency: 'NGN', orderId: purchase.reference,
    description: `Cera Funded challenge ${purchase.reference}`,
    customer: { email: user.email, phone: user.phone || '', firstName: user.firstName || 'Cera', lastName: user.lastName || 'Trader', metadata: JSON.stringify({ reference: purchase.reference }) },
  })
  const d = pick(body, 'Data') || body
  const accountNumber = String(pick(d, 'VirtualBankAccountNumber') || '')
  const transactionId = String(pick(d, 'TransactionId') || pick(d, 'Id') || '')
  if (!/^\d{10}$/.test(accountNumber) || !transactionId) throw new Error(`ALATPay did not return an account number${pick(body, 'Message') ? `: ${pick(body, 'Message')}` : ''}`)
  const bankCode = String(pick(d, 'VirtualBankCode') || '035')
  // buyers get 30 minutes on our page (ALATPay keeps the account open 24h, so a late transfer is still credited)
  const alat = new Date(pick(d, 'ExpiredAt') || Date.now() + 24 * 3600e3)
  const ours = new Date(Date.now() + PAY_WINDOW_MS)
  return {
    accountNumber, bankCode, bankName: BANKS[bankCode] || 'Wema Bank', accountName: ACCOUNT_NAME,
    transactionId, expiresAt: isNaN(alat) || alat > ours ? ours : alat,
  }
}

/** Ask ALATPay whether the transfer to an order's virtual account has arrived. */
export async function bankStatus(transactionId) {
  if (!/^[A-Za-z0-9-]{6,80}$/.test(String(transactionId || ''))) throw new Error('Bad transaction id')
  const t = txData(await call(`/bank-transfer/api/v1/bankTransfer/transactions/${encodeURIComponent(transactionId)}`))
  if (!t) throw new Error('ALATPay returned no transaction')
  if (!t.id) t.id = String(transactionId)
  return t
}

/** Check one pending bank-transfer order and create the account once the money is in. */
const lastCheck = new Map()
export async function checkBankOrder(p, { force = false } = {}) {
  if (!p || p.status !== 'pending' || p.provider !== 'alatpay' || !p.bank?.transactionId || !alatpayLive()) return { ok: false }
  const key = String(p._id)
  if (!force && Date.now() - (lastCheck.get(key) || 0) < 8000) return { ok: false, reason: 'checked recently' }
  lastCheck.set(key, Date.now())
  const t = await bankStatus(p.bank.transactionId)
  if (!OK_STATUS.has(t.status)) return { ok: false, code: 'not_received', reason: `payment is ${t.status || 'not received yet'}` }
  const out = await settle(p, t)
  if (!out.ok) Object.assign(out, { code: t.amount + 1 < p.total ? 'short' : 'rejected', received: t.amount })
  if (out.ok) console.log(`[alatpay] ${p.reference} paid by bank transfer`)
  else console.warn(`[alatpay] ${p.reference} NOT fulfilled: ${out.reason}`)
  return out
}

/** Every 2 minutes, check unpaid bank-transfer orders from the last 25 hours, so buyers who close the page still get their account. */
export function startBankTransferSweep() {
  setInterval(async () => {
    if (!alatpayLive()) return
    const list = await Purchase.find({ provider: 'alatpay', status: 'pending', 'bank.transactionId': { $type: 'string' }, createdAt: { $gte: new Date(Date.now() - 25 * 3600e3) } }).limit(50).catch(() => [])
    for (const p of list) { try { await checkBankOrder(p) } catch (e) { console.warn('[alatpay] sweep', p.reference, e.message) } }
  }, 120_000).unref?.()
}

/** Webhook signature: base64(HMAC-SHA256(raw body, webhook secret)) in the x-signature header. */
export function signatureOk(raw, sig) {
  const secret = alatpayCreds().webhookSecret
  if (!secret || !sig || !raw) return false
  const want = Buffer.from(createHmac('sha256', secret).update(raw).digest('base64'))
  const got = Buffer.from(String(sig))
  return want.length === got.length && timingSafeEqual(want, got)
}

/** Admin "Test connection": a transactions list call with the secret key. */
export async function alatpayTest() {
  const c = alatpayCreds()
  if (!c.secretKey || !c.businessId) return { ok: false, message: 'Add the Business ID and Secret Key first.' }
  try {
    await call(`/alatpaytransaction/api/v1/transactions?businessId=${encodeURIComponent(c.businessId)}&page=1&limit=1`)
    return { ok: true, message: 'Connected. ALATPay accepted the secret key.' }
  } catch (e) { return { ok: false, message: e.message } }
}
