// Single source of truth for prices: the front end catalogue in src/data/plans.js.
// Numeric rules used by the risk engine live here.
import { MARKET_PLANS, MARKET_INFO, SIZES, TEST_SIZE, TEST_STOCK, priceOf, applyCatalog, DEFAULT_DETAILS, DEFAULT_SIZES, DEFAULT_PRICES } from '../../../src/data/plans.js'

export { MARKET_PLANS, MARKET_INFO, SIZES, TEST_SIZE, TEST_STOCK, DEFAULT_DETAILS }

// Cera Prop model: one main rule on every account (evaluation and funded), a 20% pure trailing drawdown on
// equity. No daily loss limit, no minimum days, no consistency rule, no time limit.
const ONE_RULE = { daily: null, maxLoss: 0.20, maxLossType: 'trailing-equity', minDays: 0, split: 0.8 }
export const RULES = {
  forex: {
    'two-step': { ...ONE_RULE, targets: [0.10, 0.08], leverage: 100 },
    'one-step': { ...ONE_RULE, targets: [0.10], leverage: 100 },
    instant: { ...ONE_RULE, targets: [], leverage: 100 },
  },
  crypto: {
    'two-step': { ...ONE_RULE, targets: [0.10, 0.08], leverage: 10 },
    'one-step': { ...ONE_RULE, targets: [0.10], leverage: 10 },
    instant: { ...ONE_RULE, targets: [], leverage: 10 },
  },
}

/** Apply the admin's catalogue (Admin > Plans): sizes, prices, names and the rule numbers new accounts start with. */
let lastCatalog = ''
let sellOpen = false
/** Admin switch: keep selling a size when no Exness demo of that balance is free (the buyer waits for a login). */
export const sellWithoutDemo = () => sellOpen
export function applyServerCatalog(catalog) {
  const key = JSON.stringify(catalog || null)
  if (!catalog || key === lastCatalog) return
  lastCatalog = key
  sellOpen = Boolean(catalog.sellWithoutDemo)
  applyCatalog(catalog)
  for (const k of Object.keys(DEFAULT_DETAILS)) {
    const d = MARKET_PLANS.forex[k].details
    RULES.forex[k] = { ...ONE_RULE, maxLoss: d.drawdown / 100, split: d.split / 100, targets: d.targets.map((t) => t / 100), leverage: d.leverage }
  }
}

export const defaultCatalog = () => ({ sizes: [...DEFAULT_SIZES], models: Object.fromEntries(Object.keys(DEFAULT_DETAILS).map((k) => [k, { ...DEFAULT_DETAILS[k], blurb: '', prices: { ...DEFAULT_PRICES[k] } }])) })

/** What Admin > Plans edits: the live sizes, prices and details. */
export const catalogView = () => ({
  sizes: [...SIZES],
  sellWithoutDemo: sellOpen,
  models: Object.fromEntries(Object.keys(DEFAULT_DETAILS).map((k) => {
    const m = MARKET_PLANS.forex[k]
    return [k, { ...m.details, blurb: m.details.blurb || '', prices: Object.fromEntries(SIZES.map((s) => [s, m.prices[s] || 0])) }]
  })),
})

// Payout policy (same for every model):
//   first payout: 14 calendar days after funding AND at least 10% profit; then on demand, every 7 days.
//   split 80% to the trader, rising to 90% after 3 successful payouts; minimum payout ₦5,000.
export const PAYOUT = { firstDays: 14, firstProfit: 0.10, nextDays: 7, min: 5000, split: 0.8, splitUp: 0.9, splitAfter: 3 }
// Combined starting balance of a trader's live accounts can't go above this.
export const MAX_ALLOCATION = 10_000_000

// promo = { rate, code } from services/promos.js promoFor() (discount codes live in the database)
export function quote({ market, model, size }, promo = null) {
  const plan = MARKET_PLANS[market]?.[model]
  if (!plan || !(SIZES.includes(size) || (size === TEST_SIZE && market === 'forex'))) return null
  const listPrice = priceOf(plan, size)
  const rate = size === TEST_SIZE ? 0 : promo?.rate || 0
  const discount = Math.round(listPrice * rate)
  return { listPrice, discount, total: listPrice - discount, promoCode: rate ? promo.code : undefined, plan }
}

export function rulesFor(market, model, phase) {
  const r = RULES[market][model]
  const target = phase === 'phase1' ? r.targets[0] : phase === 'phase2' ? r.targets[1] : null
  return { target: target ?? null, daily: r.daily ?? null, maxLoss: r.maxLoss, maxLossType: r.maxLossType, minDays: r.minDays, consistency: r.consistency ?? null, leverage: r.leverage, split: r.split }
}

export const firstPhase = (model) => (model === 'instant' ? 'funded' : 'phase1')
