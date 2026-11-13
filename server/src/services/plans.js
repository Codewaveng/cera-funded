// Single source of truth for prices: the front end catalogue in src/data/plans.js.
// Numeric rules used by the risk engine live here.
import { MARKET_PLANS, MARKET_INFO, SIZES } from '../../../src/data/plans.js'

export { MARKET_PLANS, MARKET_INFO, SIZES }

export const RULES = {
  forex: {
    'two-step': { targets: [0.08, 0.05], daily: 0.05, maxLoss: 0.10, maxLossType: 'static', minDays: 3, leverage: 100, split: 0.8 },
    'one-step': { targets: [0.10], daily: 0.04, maxLoss: 0.06, maxLossType: 'trailing', minDays: 3, leverage: 50, split: 0.8 },
    instant: { targets: [], daily: 0.03, maxLoss: 0.06, maxLossType: 'trailing', minDays: 0, leverage: 30, split: 0.7, consistency: 0.2 },
  },
  crypto: {
    'two-step': { targets: [0.08, 0.05], daily: 0.05, maxLoss: 0.10, maxLossType: 'static', minDays: 3, leverage: 10, split: 0.8 },
    'one-step': { targets: [0.10], daily: 0.04, maxLoss: 0.07, maxLossType: 'trailing', minDays: 3, leverage: 10, split: 0.8 },
    instant: { targets: [], daily: 0.03, maxLoss: 0.06, maxLossType: 'trailing', minDays: 0, leverage: 5, split: 0.7, consistency: 0.2 },
  },
}

export const PROMOS = { CERA20: 0.2 }

export function quote({ market, model, size, promoCode }) {
  const plan = MARKET_PLANS[market]?.[model]
  if (!plan || !SIZES.includes(size)) return null
  const listPrice = plan.prices[size]
  const rate = PROMOS[(promoCode || '').trim().toUpperCase()] || 0
  const discount = Math.round(listPrice * rate)
  return { listPrice, discount, total: listPrice - discount, promoCode: rate ? promoCode.trim().toUpperCase() : undefined, plan }
}

export function rulesFor(market, model, phase) {
  const r = RULES[market][model]
  const target = phase === 'phase1' ? r.targets[0] : phase === 'phase2' ? r.targets[1] : null
  return { target: target ?? null, daily: r.daily, maxLoss: r.maxLoss, maxLossType: r.maxLossType, minDays: r.minDays, consistency: r.consistency ?? null, leverage: r.leverage, split: r.split }
}

export const firstPhase = (model) => (model === 'instant' ? 'funded' : 'phase1')
