// Payment settings an admin changes from the dashboard, stored in the database instead of environment variables.
// The PayKassa merchant password is AES-256-GCM sealed (lib/secret.js, keyed by SECRETS_KEY) and never sent back.
// Environment variables still work as a fallback, so existing setups keep running.
// Kept in memory and refreshed every 20 s, so a change applies on every server within seconds.
import mongoose from 'mongoose'
import { config } from '../config.js'
import { seal, open } from '../lib/secret.js'
import { bad } from '../lib/http.js'
import { applyServerCatalog, catalogView, defaultCatalog } from './plans.js'

const Setting = mongoose.models.Setting || mongoose.model('Setting', new mongoose.Schema({
  _id: String, // 'payments'
  freeCheckout: { type: Boolean, default: null }, // null = automatic (free until a payment provider is set up)
  paykassa: { sciId: String, sciKeySealed: String, test: { type: Boolean, default: null } },
  // ALATPay (naira): Business ID and public key go to the browser popup; secret and webhook secret stay sealed here
  alatpay: { businessId: String, publicKey: String, secretKeySealed: String, webhookSecretSealed: String },
  // Brevo email: API key sealed; sender address must be a verified sender or on the domain authenticated in Brevo
  brevo: { apiKeySealed: String, senderEmail: String, senderName: String, replyTo: String, siteUrl: String, dailyLimit: Number },
  updatedBy: String,
}, { timestamps: true }))

let doc = null
let catalogDoc = null
let keyCache = { sealed: null, plain: '' }
const openCache = new Map()
function unseal(sealed) {
  if (!sealed) return ''
  if (!openCache.has(sealed)) { try { openCache.set(sealed, open(sealed) || '') } catch { openCache.set(sealed, ''); console.error('[settings] a saved ALATPay key cannot be decrypted: SECRETS_KEY changed. Re-enter it in Admin > Payments.') } }
  return openCache.get(sealed)
}

/** ALATPay credentials, entered in Admin > Payments (environment variables as a fallback). */
export function alatpayCreds() {
  const a = doc?.alatpay || {}
  return {
    businessId: a.businessId || process.env.ALATPAY_BUSINESS_ID || '',
    publicKey: a.publicKey || process.env.ALATPAY_PUBLIC_KEY || '',
    secretKey: unseal(a.secretKeySealed) || process.env.ALATPAY_SECRET_KEY || '',
    webhookSecret: unseal(a.webhookSecretSealed) || process.env.ALATPAY_WEBHOOK_SECRET || '',
    unreadable: Boolean((a.secretKeySealed && !unseal(a.secretKeySealed)) || (a.webhookSecretSealed && !unseal(a.webhookSecretSealed))),
  }
}
/** Brevo email settings, entered in Admin > Email (environment variables as a fallback). */
export function brevoCreds() {
  const b = doc?.brevo || {}
  return {
    apiKey: unseal(b.apiKeySealed) || process.env.BREVO_API_KEY || '',
    senderEmail: b.senderEmail || process.env.MAIL_FROM || '',
    senderName: b.senderName || process.env.MAIL_FROM_NAME || 'Cera Funded',
    replyTo: b.replyTo || process.env.MAIL_REPLY_TO || '',
    siteUrl: b.siteUrl || process.env.MAIL_SITE_URL || 'https://cera.ng',
    dailyLimit: b.dailyLimit || Number(process.env.MAIL_DAILY_LIMIT) || 300,
    unreadable: Boolean(b.apiKeySealed && !unseal(b.apiKeySealed)),
  }
}
export function emailSettingsView() {
  const b = brevoCreds()
  return { senderEmail: b.senderEmail, senderName: b.senderName, replyTo: b.replyTo, siteUrl: b.siteUrl, dailyLimit: b.dailyLimit, hasKey: Boolean(b.apiKey), keyEnd: b.apiKey ? b.apiKey.slice(-6) : '', keyLooksRight: !b.apiKey || b.apiKey.startsWith('xkeysib-'), live: Boolean(b.apiKey && b.senderEmail), unreadable: b.unreadable }
}
// Ask Brevo whether a key works (GET /v3/account) before it is saved, so a wrong paste is caught right away.
async function checkBrevoKey(k) {
  let r
  try { r = await fetch('https://api.brevo.com/v3/account', { headers: { 'api-key': k, accept: 'application/json' }, signal: AbortSignal.timeout(15000) }) }
  catch (e) { throw bad(`Could not reach Brevo to check the key: ${e.message}`) }
  if (r.ok) return
  const data = await r.json().catch(() => ({}))
  throw bad(`Brevo did not accept this key${data?.message ? ` (${data.message})` : ''}. Copy the whole key from Brevo > SMTP & API > API keys right after generating it; it is shown only once.`)
}
export async function saveEmailSettings(input, who) {
  const set = { updatedBy: who }
  if (input.clear) Object.assign(set, { 'brevo.apiKeySealed': null, 'brevo.senderEmail': '', 'brevo.senderName': '', 'brevo.replyTo': '' })
  else {
    if (typeof input.senderEmail === 'string') set['brevo.senderEmail'] = input.senderEmail.trim().toLowerCase()
    if (typeof input.senderName === 'string') set['brevo.senderName'] = input.senderName.trim()
    if (typeof input.replyTo === 'string') set['brevo.replyTo'] = input.replyTo.trim().toLowerCase()
    if (Number.isInteger(input.dailyLimit) && input.dailyLimit >= 10 && input.dailyLimit <= 1_000_000) set['brevo.dailyLimit'] = input.dailyLimit
    if (typeof input.siteUrl === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(input.siteUrl.trim().replace(/\/$/, '')) && !/\.onrender\.com/i.test(input.siteUrl)) set['brevo.siteUrl'] = input.siteUrl.trim().replace(/\/$/, '')
    if (typeof input.apiKey === 'string' && input.apiKey.trim()) {
      const k = input.apiKey.trim()
      if (!k.startsWith('xkeysib-') && !k.startsWith('xsmtpsib-')) throw bad(`That doesn't look like a Brevo API key (it should start with xkeysib-). If your browser filled in a saved password, clear the box and paste the key again.`)
      if (k.startsWith('xsmtpsib-')) throw bad('That is a Brevo SMTP key. Use an API key instead: Brevo > SMTP & API > API keys > Generate (it starts with xkeysib-).')
      if (/\s/.test(k)) throw bad('The key has spaces or line breaks in it. Copy it again in one piece.')
      await checkBrevoKey(k)
      set['brevo.apiKeySealed'] = seal(k)
    }
  }
  await Setting.updateOne({ _id: 'payments' }, { $set: set }, { upsert: true })
  await loadSettings()
  return emailSettingsView()
}
export const alatpayLive = () => { const c = alatpayCreds(); return Boolean(c.businessId && c.publicKey && c.secretKey) }

// The plan catalogue (Admin > Plans) is a second settings document, applied to the shared plan objects on load.
const Catalog = mongoose.models.Catalog || mongoose.model('Catalog', new mongoose.Schema({ _id: String, catalog: mongoose.Schema.Types.Mixed, updatedBy: String }, { timestamps: true }))
export async function loadSettings() {
  try { doc = await Setting.findById('payments').lean() } catch (e) { console.warn('[settings] could not load', e.message) }
  try { catalogDoc = await Catalog.findById('plans').lean(); applyServerCatalog(catalogDoc?.catalog || defaultCatalog()) } catch (e) { console.warn('[settings] could not load plans', e.message) }
  return doc
}
export async function saveCatalog(catalog, who) {
  await Catalog.updateOne({ _id: 'plans' }, { $set: { catalog, updatedBy: who } }, { upsert: true })
  await loadSettings()
  return catalogView()
}
export async function resetCatalog() { await Catalog.deleteOne({ _id: 'plans' }); await loadSettings(); return catalogView() }
export const catalogMeta = () => ({ updatedAt: catalogDoc?.updatedAt || null, updatedBy: catalogDoc?.updatedBy || null, custom: Boolean(catalogDoc) })
export const SettingModels = () => [Setting, Catalog]
export function startSettingsRefresh() { loadSettings(); setInterval(loadSettings, 20_000).unref?.() }

function sciKey() {
  const sealed = doc?.paykassa?.sciKeySealed
  if (!sealed) return config.paykassa.sciKey
  if (keyCache.sealed !== sealed) {
    try { keyCache = { sealed, plain: open(sealed) || '' } } catch { keyCache = { sealed, plain: '' }; console.error('[settings] PayKassa password cannot be decrypted: SECRETS_KEY differs from the one used to save it. Re-enter it in Admin > Payments.') }
  }
  return keyCache.plain
}

/** Current PayKassa credentials: database first, then environment. */
export function paykassaCreds() {
  return {
    sciId: doc?.paykassa?.sciId || config.paykassa.sciId,
    sciKey: sciKey(),
    test: doc?.paykassa?.test ?? config.paykassa.test,
    url: config.paykassa.url,
  }
}

/** Is checkout free right now? Admin switch first, then FREE_CHECKOUT, then automatic. */
export function freeCheckout() {
  if (typeof doc?.freeCheckout === 'boolean') return doc.freeCheckout
  if (process.env.FREE_CHECKOUT) return process.env.FREE_CHECKOUT === 'true'
  const c = paykassaCreds()
  return !(c.sciId && c.sciKey) && !config.paystack.secret && !alatpayLive()
}

// Last answer from PayKassa, so Admin > Payments can show why checkout failed (kept in memory per server).
let lastPk = { error: null, at: null }
export function recordPaykassaResult(error) { lastPk = { error: error || null, at: new Date() } }

/** What the admin page shows. The password itself never leaves the server. */
export function paymentSettingsView() {
  const c = paykassaCreds()
  return {
    freeCheckout: freeCheckout(),
    freeCheckoutMode: typeof doc?.freeCheckout === 'boolean' ? 'manual' : 'auto',
    paykassa: {
      sciId: c.sciId || '', hasKey: Boolean(c.sciKey), test: Boolean(c.test),
      source: doc?.paykassa?.sciId ? 'admin' : config.paykassa.sciId ? 'environment' : 'none',
      keyUnreadable: Boolean(doc?.paykassa?.sciKeySealed && !sciKey()),
    },
    alatpay: (() => { const a = alatpayCreds(); return { businessId: a.businessId, publicKey: a.publicKey, hasSecret: Boolean(a.secretKey), hasWebhookSecret: Boolean(a.webhookSecret), live: alatpayLive(), unreadable: a.unreadable, webhookUrl: `${config.clientOrigin}/api/webhooks/alatpay` } })(),
    urls: {
      process: `${config.clientOrigin}/api/webhooks/paykassa`,
      success: `${config.clientOrigin}/dashboard/new-challenge?paid=1`,
      fail: `${config.clientOrigin}/dashboard/new-challenge`,
    },
    updatedAt: doc?.updatedAt || null, updatedBy: doc?.updatedBy || null,
    lastPaykassa: lastPk,
  }
}

/** Save changes from the admin page. A blank password keeps the saved one; clearKey removes it. */
export async function savePaymentSettings(input, who) {
  const set = { updatedBy: who }
  if (typeof input.freeCheckout === 'boolean' || input.freeCheckout === null) set.freeCheckout = input.freeCheckout
  if (typeof input.sciId === 'string') set['paykassa.sciId'] = input.sciId.trim()
  if (typeof input.test === 'boolean') set['paykassa.test'] = input.test
  if (input.clearKey) set['paykassa.sciKeySealed'] = null
  else if (typeof input.sciKey === 'string' && input.sciKey.trim()) set['paykassa.sciKeySealed'] = seal(input.sciKey.trim())
  const al = input.alatpay
  if (al) {
    if (al.clear) Object.assign(set, { 'alatpay.businessId': '', 'alatpay.publicKey': '', 'alatpay.secretKeySealed': null, 'alatpay.webhookSecretSealed': null })
    else {
      if (typeof al.businessId === 'string') set['alatpay.businessId'] = al.businessId.trim()
      if (typeof al.publicKey === 'string') set['alatpay.publicKey'] = al.publicKey.trim()
      if (typeof al.secretKey === 'string' && al.secretKey.trim()) set['alatpay.secretKeySealed'] = seal(al.secretKey.trim())
      if (typeof al.webhookSecret === 'string' && al.webhookSecret.trim()) set['alatpay.webhookSecretSealed'] = seal(al.webhookSecret.trim())
    }
  }
  await Setting.updateOne({ _id: 'payments' }, { $set: set }, { upsert: true })
  await loadSettings()
  return paymentSettingsView()
}
