// Payment settings an admin changes from the dashboard, stored in the database instead of environment variables.
// The PayKassa merchant password is AES-256-GCM sealed (lib/secret.js, keyed by SECRETS_KEY) and never sent back.
// Environment variables still work as a fallback, so existing setups keep running.
// Kept in memory and refreshed every 20 s, so a change applies on every server within seconds.
import mongoose from 'mongoose'
import { config } from '../config.js'
import { seal, open } from '../lib/secret.js'

const Setting = mongoose.models.Setting || mongoose.model('Setting', new mongoose.Schema({
  _id: String, // 'payments'
  freeCheckout: { type: Boolean, default: null }, // null = automatic (free until a payment provider is set up)
  paykassa: { sciId: String, sciKeySealed: String, test: { type: Boolean, default: null } },
  updatedBy: String,
}, { timestamps: true }))

let doc = null
let keyCache = { sealed: null, plain: '' }

export async function loadSettings() {
  try { doc = await Setting.findById('payments').lean() } catch (e) { console.warn('[settings] could not load', e.message) }
  return doc
}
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
  return !(c.sciId && c.sciKey) && !config.paystack.secret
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
  await Setting.updateOne({ _id: 'payments' }, { $set: set }, { upsert: true })
  await loadSettings()
  return paymentSettingsView()
}
