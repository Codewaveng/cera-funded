// Challenge catalogue: one platform, MetaTrader 5 (Exness demos): forex, gold, indices and crypto.
// Three models, naira-denominated sizes. Prices and rules from the Cera Prop model.
export const SIZES = [50000, 100000, 200000, 500000, 1000000, 2000000, 5000000, 10000000]
export const MAX_ALLOCATION = 10000000 // combined starting balance of a trader's live accounts
// Test account for checking payments end to end: a ₦100 account that costs ₦100, no promo, 10 in stock.
// Sold only in the dashboard and not tied to the MT5 pool (it waits for a login like any account with no free demo).
export const TEST_SIZE = 100
export const TEST_PRICE = 100
export const TEST_STOCK = 10
export const priceOf = (plan, size) => (size === TEST_SIZE ? TEST_PRICE : plan.prices[size])

// Cera Prop launch fees. One main rule everywhere: 20% pure trailing drawdown.
const PRICES = {
  'two-step': { 50000: 4500, 100000: 7500, 200000: 12000, 500000: 25000, 1000000: 45000, 2000000: 80000, 5000000: 175000, 10000000: 320000 },
  'one-step': { 50000: 6000, 100000: 9500, 200000: 15000, 500000: 32000, 1000000: 58000, 2000000: 105000, 5000000: 230000, 10000000: 420000 },
  instant: { 50000: 12000, 100000: 18000, 200000: 28000, 500000: 55000, 1000000: 95000, 2000000: 170000, 5000000: 380000, 10000000: 700000 },
}
const COMMON = { daily: 'None', max: '20% trailing', days: 'None', split: '80% up to 90%' }
const ruleRows = (target, extra) => [
  ['Profit target', target], ['Drawdown', '20% trailing on equity'], ['Daily loss limit', 'None'], ['Min trading days', 'None'],
  ['Time limit', 'Unlimited'], ['Consistency rule', 'None'], ['Profit split', '80%, rising to 90% after 3 payouts'], ...extra,
  ['First payout', 'After 14 days and 10% profit'], ['Then', 'On demand, every 7 days'],
]
function models(m) {
  const lev = m === 'forex' ? [['Leverage', '1:100']] : [['Leverage', 'BTC, ETH 1:10 · alts 1:5'], ['Trading hours', '24/7, weekends included']]
  const where = 'on MT5'
  return {
    'two-step': {
      key: 'two-step', name: '2 Step', tag: 'Lowest fee', short: 'Two phases, lowest price',
      blurb: `Hit 10%, then 8%, ${where}. One rule only: a 20% trailing drawdown. No daily limit, no time limit.`,
      prices: PRICES['two-step'], target: '10% then 8%', ...COMMON, leverage: lev[0][1],
      rules: ruleRows('Phase 1: 10% · Phase 2: 8%', lev),
    },
    'one-step': {
      key: 'one-step', name: '1 Step', tag: 'Most popular', short: 'One target, then funded',
      blurb: `One phase, one target. Hit 10% ${where} and you are funded. No daily limit, no minimum days.`,
      prices: PRICES['one-step'], target: '10%', ...COMMON, leverage: lev[0][1],
      rules: ruleRows('10%', lev),
    },
    instant: {
      key: 'instant', name: 'Instant', tag: 'No evaluation', short: 'Funded from day one',
      blurb: `Skip the challenge and trade funded ${where} from day one. Same single rule: 20% trailing drawdown.`,
      prices: PRICES.instant, target: 'None', ...COMMON, leverage: lev[0][1],
      rules: ruleRows('None', lev),
    },
  }
}
const forexModels = models('forex')
const cryptoModels = models('crypto')

export const MARKET_INFO = {
  forex: { key: 'forex', name: 'MT5', title: 'Forex, gold, indices & crypto', venue: 'MetaTrader 5', platforms: ['MT5'], hours: '24/5, crypto 24/7', instruments: 'Forex pairs, gold, silver, indices and crypto', blurb: 'Trade forex, gold, indices and crypto on MetaTrader 5.' },
  // older crypto accounts only (no longer sold)
  crypto: { key: 'crypto', name: 'Crypto', title: 'Crypto', venue: 'Cera terminal', platforms: ['Hyperliquid'], hours: '24/7', instruments: 'Crypto', blurb: 'Older crypto challenge accounts.' },
}

export const MARKET_PLANS = { forex: forexModels, crypto: cryptoModels }
export const PLANS = forexModels
export const PLAN_ORDER = ['instant', 'one-step', 'two-step']
// cheapest challenge on sale (₦4,500, 2 Step ₦50K), for "get funded from" buttons
export const FROM_PRICE = Math.min(...Object.values(PRICES).flatMap((p) => Object.values(p)))

const trim = (x) => String(+x.toFixed(2)).replace(/\.0+$/, '')
// ₦50K, ₦2M, ₦10M
export const fmtSize = (n) => (n >= 1e9 ? `₦${trim(n / 1e9)}B` : n >= 1e6 ? `₦${trim(n / 1e6)}M` : n >= 1e3 ? `₦${trim(n / 1e3)}K` : `₦${n}`)
// ₦1,250,000. Losses use accounting brackets, (₦12,400), so no dash ever shows.
export const naira = (n, digits = 0) => {
  const s = `₦${Math.abs(n).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
  return n < 0 ? `(${s})` : s
}
export const fmtMoney = (n, digits = 0) => naira(n, digits)
