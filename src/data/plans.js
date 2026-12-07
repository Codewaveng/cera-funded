// Challenge catalogue: one platform, MetaTrader 5 (Exness demos): forex.
// Two models on sale (2 Step, 1 Step), naira-denominated sizes. Instant is no longer sold; its data stays for
// accounts bought before. Naira-denominated sizes. Prices and rules from the Cera Prop model.
export const SIZES = [50000, 100000, 200000, 500000, 1000000, 2000000, 5000000, 10000000]
export const MAX_ALLOCATION = 10000000 // combined starting balance of a trader's live accounts
// Test account for checking payments end to end: a ₦100 account that costs ₦100, no promo, 10 in stock.
// Sold only in the dashboard and not tied to the MT5 pool (it waits for a login like any account with no free demo).
export const TEST_SIZE = 100
export const TEST_PRICE = 100
export const TEST_STOCK = 10
export const priceOf = (plan, size) => (size === TEST_SIZE ? TEST_PRICE : plan.prices[size])

// Cera Prop launch fees. One main rule everywhere: 20% pure trailing drawdown.
// These are the defaults; an admin can change sizes, prices and plan details in Admin > Plans (applyCatalog below).
const PRICES = {
  'two-step': { 50000: 4500, 100000: 7500, 200000: 12000, 500000: 25000, 1000000: 45000, 2000000: 80000, 5000000: 175000, 10000000: 320000 },
  'one-step': { 50000: 6000, 100000: 9500, 200000: 15000, 500000: 32000, 1000000: 58000, 2000000: 105000, 5000000: 230000, 10000000: 420000 },
  instant: { 50000: 12000, 100000: 18000, 200000: 28000, 500000: 55000, 1000000: 95000, 2000000: 170000, 5000000: 380000, 10000000: 700000 },
}
export const DEFAULT_SIZES = [...SIZES]
export const DEFAULT_PRICES = JSON.parse(JSON.stringify(PRICES))
// Editable plan details (numbers in percent). Defaults = the Cera Prop model.
export const DEFAULT_DETAILS = {
  'two-step': { name: '2 Step', tag: 'Lowest fee', short: 'Two phases, lowest price', targets: [10, 8], drawdown: 20, split: 80, leverage: 100 },
  'one-step': { name: '1 Step', tag: 'Most popular', short: 'One target, then funded', targets: [10], drawdown: 20, split: 80, leverage: 100 },
  instant: { name: 'Instant', tag: 'No evaluation', short: 'Funded from day one', targets: [], drawdown: 20, split: 80, leverage: 100 },
}
const pct = (n) => `${+Number(n).toFixed(2)}%`
const targetText = (t) => (!t.length ? 'None' : t.map(pct).join(' then '))
const ruleRows = (d, extra) => [
  ['Profit target', d.targets.length === 2 ? `Phase 1: ${pct(d.targets[0])} · Phase 2: ${pct(d.targets[1])}` : targetText(d.targets)], ['Drawdown', `${pct(d.drawdown)} trailing on equity`], ['Daily loss limit', 'None'], ['Min trading days', 'None'],
  ['Time limit', 'Unlimited'], ['Consistency rule', 'None'], ['Profit split', `${pct(d.split)}, rising to 90% after 3 payouts`], ...extra,
  ['First payout', 'After 14 days and 10% profit'], ['Then', 'On demand, every 7 days'],
]
function blurbFor(key, d, where) {
  if (d.blurb) return d.blurb
  if (key === 'two-step') return `Hit ${targetText(d.targets)}, ${where}. One rule only: a ${pct(d.drawdown)} trailing drawdown. No daily limit, no time limit.`
  if (key === 'one-step') return `One phase, one target. Hit ${targetText(d.targets)} ${where} and you are funded. No daily limit, no minimum days.`
  return `Skip the challenge and trade funded ${where} from day one. Same single rule: ${pct(d.drawdown)} trailing drawdown.`
}
function buildModel(key, d, m) {
  const lev = m === 'forex' ? [['Leverage', `1:${d.leverage}`]] : [['Leverage', 'BTC, ETH 1:10 · alts 1:5'], ['Trading hours', '24/7, weekends included']]
  return {
    key, name: d.name, tag: d.tag, short: d.short, blurb: blurbFor(key, d, 'on MT5'),
    prices: PRICES[key], target: targetText(d.targets), daily: 'None', max: `${pct(d.drawdown)} trailing`, days: 'None', split: `${pct(d.split)} up to 90%`, leverage: lev[0][1],
    rules: ruleRows(d, lev), details: d,
  }
}
function models(m, details = DEFAULT_DETAILS) {
  return Object.fromEntries(Object.keys(DEFAULT_DETAILS).map((k) => [k, buildModel(k, { ...DEFAULT_DETAILS[k], ...(details[k] || {}) }, m)]))
}
const forexModels = models('forex')
const cryptoModels = models('crypto')

export const MARKET_INFO = {
  forex: { key: 'forex', name: 'MT5', title: 'Forex', venue: 'MetaTrader 5', platforms: ['MT5'], hours: '24/5', instruments: 'Forex majors, minors and exotics, plus gold', blurb: 'Trade forex on MetaTrader 5.' },
  // older crypto accounts only (no longer sold)
  crypto: { key: 'crypto', name: 'Crypto', title: 'Crypto', venue: 'Cera terminal', platforms: ['Hyperliquid'], hours: '24/7', instruments: 'Crypto', blurb: 'Older crypto challenge accounts.' },
}

export const MARKET_PLANS = { forex: forexModels, crypto: cryptoModels }
// live size range from the admin's plans, e.g. "₦500K to ₦10M" (read at render time, after applyCatalog)
export const sizeRange = () => `${fmtSize(SIZES[0])} to ${fmtSize(SIZES[SIZES.length - 1])}`
export const maxSize = () => fmtSize(SIZES[SIZES.length - 1])
export const PLANS = forexModels
export const PLAN_ORDER = ['one-step', 'two-step']
// models that can be bought or given out; 'instant' accounts bought earlier keep working
export const ON_SALE = ['two-step', 'one-step']
// cheapest challenge on sale (₦4,500, 2 Step ₦50K), for "get funded from" buttons
export let FROM_PRICE = Math.min(...Object.values(PRICES).flatMap((p) => Object.values(p)))

/**
 * Apply the admin's catalogue (Admin > Plans) on top of the defaults. Changes the shared objects in place, so every
 * page and the server see the same sizes, prices and details. catalog = { sizes: [n], models: { key: { prices: {size: price}, name, tag, short, blurb, targets, drawdown, split, leverage } } }
 */
// the discount code shown in the site banner ({ code, percent } or null), set from the catalogue
let bannerPromo = null
export const promoBanner = () => bannerPromo
export function applyCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object') return
  bannerPromo = catalog.promo && catalog.promo.code ? { code: catalog.promo.code, percent: catalog.promo.percent } : null
  const sizes = Array.isArray(catalog.sizes) ? catalog.sizes.map(Number).filter((n) => Number.isFinite(n) && n >= 1000).sort((a, b) => a - b) : null
  if (sizes?.length) SIZES.splice(0, SIZES.length, ...[...new Set(sizes)])
  for (const k of Object.keys(DEFAULT_DETAILS)) {
    const c = catalog.models?.[k] || {}
    if (c.prices && typeof c.prices === 'object') for (const [sz, pr] of Object.entries(c.prices)) if (Number(pr) > 0) PRICES[k][sz] = Math.round(Number(pr))
    const d = { ...DEFAULT_DETAILS[k], ...Object.fromEntries(Object.entries(c).filter(([key]) => key !== 'prices')) }
    Object.assign(forexModels[k], buildModel(k, d, 'forex'))
    Object.assign(cryptoModels[k], buildModel(k, d, 'crypto'))
  }
  FROM_PRICE = Math.min(...Object.keys(DEFAULT_DETAILS).flatMap((k) => SIZES.map((sz) => PRICES[k][sz] || Infinity)))
}

const trim = (x) => String(+x.toFixed(2)).replace(/\.0+$/, '')
// ₦50K, ₦2M, ₦10M
export const fmtSize = (n) => (n >= 1e9 ? `₦${trim(n / 1e9)}B` : n >= 1e6 ? `₦${trim(n / 1e6)}M` : n >= 1e3 ? `₦${trim(n / 1e3)}K` : `₦${n}`)
// ₦1,250,000. Losses use accounting brackets, (₦12,400), so no dash ever shows.
export const naira = (n, digits = 0) => {
  const s = `₦${Math.abs(n).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
  return n < 0 ? `(${s})` : s
}
export const fmtMoney = (n, digits = 0) => naira(n, digits)
