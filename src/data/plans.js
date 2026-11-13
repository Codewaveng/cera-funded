// Challenge catalogue: two markets (Forex on MT5/cTrader, Crypto perps on Hyperliquid),
// three models each, naira-denominated sizes. Prices and rules are a proposal; confirm before launch.
export const SIZES = [200000, 500000, 1000000, 2500000, 5000000, 10000000]
export const MAX_ALLOCATION = 50000000

const forexModels = {
  'two-step': {
    key: 'two-step', name: '2 Step', tag: 'Most popular', short: 'Two phases, widest drawdown',
    blurb: 'Two relaxed phases and a 10% max loss. The classic route to a funded naira account.',
    prices: { 200000: 9500, 500000: 18500, 1000000: 32000, 2500000: 69000, 5000000: 129000, 10000000: 239000 },
    target: '8% then 5%', daily: '5%', max: '10% static', days: '3 per phase', split: '80% up to 90%', leverage: '1:100',
    rules: [['Profit target', 'Phase 1: 8% · Phase 2: 5%'], ['Daily loss limit', '5%'], ['Max loss', '10% static'], ['Min trading days', '3 per phase'], ['Time limit', 'Unlimited'], ['Profit split', '80%, scaling to 90%'], ['Leverage', '1:100'], ['First payout', '14 days after funding'], ['Fee refund', 'With your first payout']],
  },
  'one-step': {
    key: 'one-step', name: '1 Step', tag: 'Fastest', short: 'One target, then funded',
    blurb: 'One phase, one target. Hit 10% and you are funded.',
    prices: { 200000: 11500, 500000: 22500, 1000000: 39000, 2500000: 84000, 5000000: 157000, 10000000: 289000 },
    target: '10%', daily: '4%', max: '6% trailing', days: '3', split: '80% up to 90%', leverage: '1:50',
    rules: [['Profit target', '10%'], ['Daily loss limit', '4%'], ['Max loss', '6% trailing'], ['Min trading days', '3'], ['Time limit', 'Unlimited'], ['Profit split', '80%, scaling to 90%'], ['Leverage', '1:50'], ['First payout', '14 days after funding'], ['Fee refund', 'With your first payout']],
  },
  instant: {
    key: 'instant', name: 'Instant', tag: 'No evaluation', short: 'Funded from day one',
    blurb: 'Skip the challenge. Trade a funded account from day one with tighter risk rules.',
    prices: { 200000: 24000, 500000: 52000, 1000000: 95000, 2500000: 219000, 5000000: 419000, 10000000: 799000 },
    target: 'None', daily: '3%', max: '6% trailing', days: 'None', split: '70% up to 80%', leverage: '1:30',
    rules: [['Profit target', 'None'], ['Daily loss limit', '3%'], ['Max loss', '6% trailing'], ['Consistency', 'Best day under 20% of profit'], ['Time limit', 'Unlimited'], ['Profit split', '70%, scaling to 80%'], ['Leverage', '1:30'], ['First payout', '7 days after start'], ['Fee refund', 'Not applicable']],
  },
}

const cryptoModels = {
  'two-step': {
    key: 'two-step', name: '2 Step', tag: 'Most popular', short: 'Two phases, room to breathe',
    blurb: 'Two phases on Hyperliquid perps with a 10% max loss. Trade 24/7, weekends included.',
    prices: { 200000: 11000, 500000: 21500, 1000000: 37000, 2500000: 79000, 5000000: 149000, 10000000: 275000 },
    target: '8% then 5%', daily: '5%', max: '10% static', days: '3 per phase', split: '80% up to 90%', leverage: 'Up to 1:10',
    rules: [['Profit target', 'Phase 1: 8% · Phase 2: 5%'], ['Daily loss limit', '5%'], ['Max loss', '10% static'], ['Min trading days', '3 per phase'], ['Trading hours', '24/7, weekends included'], ['Profit split', '80%, scaling to 90%'], ['Leverage', 'BTC, ETH 1:10 · alts 1:5'], ['Funding fees', 'Counted in your P&L'], ['Fee refund', 'With your first payout']],
  },
  'one-step': {
    key: 'one-step', name: '1 Step', tag: 'Fastest', short: 'One target on Hyperliquid',
    blurb: 'One phase on Hyperliquid perps. Hit 10% and you are funded.',
    prices: { 200000: 13500, 500000: 26000, 1000000: 45000, 2500000: 96000, 5000000: 179000, 10000000: 329000 },
    target: '10%', daily: '4%', max: '7% trailing', days: '3', split: '80% up to 90%', leverage: 'Up to 1:10',
    rules: [['Profit target', '10%'], ['Daily loss limit', '4%'], ['Max loss', '7% trailing'], ['Min trading days', '3'], ['Trading hours', '24/7, weekends included'], ['Profit split', '80%, scaling to 90%'], ['Leverage', 'BTC, ETH 1:10 · alts 1:5'], ['Funding fees', 'Counted in your P&L'], ['Fee refund', 'With your first payout']],
  },
  instant: {
    key: 'instant', name: 'Instant', tag: 'No evaluation', short: 'Trade Hyperliquid funded today',
    blurb: 'Skip the challenge and trade Hyperliquid perps funded from day one.',
    prices: { 200000: 27000, 500000: 58000, 1000000: 105000, 2500000: 239000, 5000000: 459000, 10000000: 869000 },
    target: 'None', daily: '3%', max: '6% trailing', days: 'None', split: '70% up to 80%', leverage: 'Up to 1:5',
    rules: [['Profit target', 'None'], ['Daily loss limit', '3%'], ['Max loss', '6% trailing'], ['Consistency', 'Best day under 20% of profit'], ['Trading hours', '24/7, weekends included'], ['Profit split', '70%, scaling to 80%'], ['Leverage', 'Up to 1:5'], ['First payout', '7 days after start'], ['Fee refund', 'Not applicable']],
  },
}

export const MARKET_INFO = {
  forex: { key: 'forex', name: 'Forex', title: 'Forex & gold', venue: 'MT5 or cTrader', platforms: ['MT5', 'cTrader'], hours: '24/5', instruments: '40+ FX pairs, gold, silver and indices', blurb: 'Trade majors, minors, gold and indices on MetaTrader 5 or cTrader with raw spreads.' },
  crypto: { key: 'crypto', name: 'Crypto', title: 'Crypto perps', venue: 'Hyperliquid', platforms: ['Hyperliquid'], hours: '24/7', instruments: 'BTC, ETH, SOL, HYPE and 100+ perps', blurb: 'Trade perpetual futures on Hyperliquid, the fastest onchain order book. Real depth, real funding, 24/7.' },
}

export const MARKET_PLANS = { forex: forexModels, crypto: cryptoModels }
export const PLANS = forexModels
export const PLAN_ORDER = ['instant', 'one-step', 'two-step']

const trim = (x) => String(+x.toFixed(2)).replace(/\.0+$/, '')
// ₦200K, ₦2.5M, ₦10M
export const fmtSize = (n) => (n >= 1e9 ? `₦${trim(n / 1e9)}B` : n >= 1e6 ? `₦${trim(n / 1e6)}M` : n >= 1e3 ? `₦${trim(n / 1e3)}K` : `₦${n}`)
// ₦1,250,000. Losses use accounting brackets, (₦12,400), so no dash ever shows.
export const naira = (n, digits = 0) => {
  const s = `₦${Math.abs(n).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
  return n < 0 ? `(${s})` : s
}
export const fmtMoney = (n, digits = 0) => naira(n, digits)
