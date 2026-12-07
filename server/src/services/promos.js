// Discount codes created in Admin > Discounts. A code takes a percentage off the challenge fee, can be limited by
// number of uses and an end date, and one code can be shown in the site banner. Uses count when an order is paid.
import { randomBytes } from 'node:crypto'
import { PromoCode } from '../models/index.js'
import { TEST_SIZE } from './plans.js'

export const cleanCode = (c) => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
export const generateCode = (prefix = 'CERA') => `${cleanCode(prefix).slice(0, 10) || 'CERA'}${randomBytes(3).toString('hex').toUpperCase()}`

function check(p, now = new Date()) {
  if (!p) return 'That code isn\'t valid.'
  if (!p.active) return 'That code is no longer active.'
  if (p.startsAt && p.startsAt > now) return 'That code isn\'t active yet.'
  if (p.expiresAt && p.expiresAt < now) return 'That code has expired.'
  if (p.maxUses && p.uses >= p.maxUses) return 'That code has been fully used.'
  return null
}

/** The discount for a code at checkout: { rate (0-1), code } or { rate: 0, reason }. The test account never takes codes. */
export async function promoFor(code, size) {
  const c = cleanCode(code)
  if (!c) return { rate: 0 }
  if (size === TEST_SIZE) return { rate: 0, reason: 'Codes don\'t apply to the test account.' }
  const p = await PromoCode.findOne({ code: c }).lean()
  const reason = check(p)
  return reason ? { rate: 0, reason } : { rate: p.percent / 100, code: p.code, percent: p.percent }
}

/** Count a use when an order paid with a code (free/admin orders don't count). */
export async function countUse(code) {
  const c = cleanCode(code)
  if (c) await PromoCode.updateOne({ code: c }, { $inc: { uses: 1 }, $set: { lastUsedAt: new Date() } }).catch(() => {})
}

// The code shown in the site banner (cached briefly; the catalogue endpoint sends it to every visitor).
let banner = { at: 0, value: null }
export async function bannerPromo() {
  if (Date.now() - banner.at < 30_000) return banner.value
  const p = await PromoCode.findOne({ banner: true }).sort({ updatedAt: -1 }).lean().catch(() => null)
  banner = { at: Date.now(), value: p && !check(p) ? { code: p.code, percent: p.percent } : null }
  return banner.value
}
export const resetBannerCache = () => { banner = { at: 0, value: null } }

/** First run: keep the launch code that was hard-coded before, so nothing changes until the admin edits it. */
export async function ensureDefaultPromo() {
  try {
    if (await PromoCode.estimatedDocumentCount() === 0) await PromoCode.create({ code: 'CERA20', percent: 20, active: true, banner: true, note: 'Launch offer', createdBy: 'system' })
  } catch (e) { if (e.code !== 11000) console.warn('[promos] could not create the launch code', e.message) }
}
