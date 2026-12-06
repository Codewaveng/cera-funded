// PLACEHOLDER DATA, every name, amount and quote below is sample content for the
// front end only. Replace with verified data from the backend before launch.

export const STATS = [
  { value: 620, suffix: 'M+', prefix: '₦', label: 'Rewards paid' },
  { value: 18400, suffix: '+', label: 'Traders onboarded' },
  { value: 24, prefix: '<', suffix: 'h', label: 'Payout review' },
  { value: 90, suffix: '%', label: 'Max profit split' },
]

export const PAYOUTS = [
  { name: 'Chinedu O.', country: 'NG', city: 'Lagos', amount: 428050, plan: '2 Step · ₦5M', date: 'Nov 11', market: 'XAUUSD' },
  { name: 'Amara K.', country: 'NG', city: 'Enugu', amount: 191200, plan: '1 Step · ₦2.5M', date: 'Nov 11', market: 'BTCUSD' },
  { name: 'Tunde A.', country: 'NG', city: 'Ibadan', amount: 841260, plan: '2 Step · ₦10M', date: 'Nov 10', market: 'EURUSD' },
  { name: 'Kwame B.', country: 'GH', city: 'Accra', amount: 265025, plan: '1 Step · ₦2.5M', date: 'Nov 10', market: 'ETHUSD' },
  { name: 'Halima S.', country: 'NG', city: 'Abuja', amount: 512000, plan: '1 Step · ₦5M', date: 'Nov 9', market: 'GBPJPY' },
  { name: 'Emeka N.', country: 'NG', city: 'Port Harcourt', amount: 330540, plan: '2 Step · ₦5M', date: 'Nov 9', market: 'SOLUSD' },
  { name: 'Ifeoma E.', country: 'NG', city: 'Lagos', amount: 1294000, plan: '2 Step · ₦10M', date: 'Nov 8', market: 'XAUUSD' },
  { name: 'Wanjiru M.', country: 'KE', city: 'Nairobi', amount: 221080, plan: '1 Step · ₦2.5M', date: 'Nov 8', market: 'BTCUSD' },
  { name: 'Yusuf D.', country: 'NG', city: 'Kano', amount: 98015, plan: '2 Step · ₦1M', date: 'Nov 7', market: 'USDJPY' },
  { name: 'Bisola F.', country: 'NG', city: 'Abeokuta', amount: 607500, plan: '2 Step · ₦10M', date: 'Nov 7', market: 'NAS100' },
]

export const TESTIMONIALS = [
  { name: 'Chinedu O.', role: 'Funded · 2 Step ₦10M', country: 'NG', quote: 'The dashboard shows exactly how far I am from the drawdown floor before I place a trade. That alone kept me in the game through phase 2.' },
  { name: 'Halima S.', role: 'Funded · 1 Step ₦5M', country: 'NG', quote: 'Rules are written in plain English. No surprise clauses when I asked for my payout, it hit my GTBank the same day.' },
  { name: 'Emeka N.', role: 'Funded · 2 Step ₦5M', country: 'NG', quote: 'I trade EURUSD and gold side by side on one account. Spreads were tight and execution felt like a live broker.' },
  { name: 'Kwame B.', role: '1 Step · ₦2.5M', country: 'GH', quote: 'One target and I was funded. I shared my certificate the same day, and my first split came right on schedule.' },
  { name: 'Tunde A.', role: 'Funded · 2 Step ₦10M', country: 'NG', quote: 'Paying the fee in USDT took two minutes and my MT5 login came straight after. Support on WhatsApp actually answers, even on Sunday.' },
  { name: 'Bisola F.', role: 'Funded · 1 Step ₦2.5M', country: 'NG', quote: 'Clean platform, clear objectives and a certificate I could actually share. Feels like a serious firm.' },
]

export const LEADERBOARD = [
  ['Ifeoma E.', 'NG', 10000000, 18.4, 41, 71],
  ['Tunde A.', 'NG', 10000000, 16.1, 33, 68],
  ['Kwame B.', 'GH', 5000000, 14.7, 52, 64],
  ['Halima S.', 'NG', 5000000, 13.9, 27, 66],
  ['Chinedu O.', 'NG', 5000000, 12.2, 38, 61],
  ['Emeka N.', 'NG', 2500000, 11.8, 64, 58],
  ['Bisola F.', 'NG', 2500000, 10.9, 22, 63],
  ['Amara K.', 'NG', 2500000, 10.3, 19, 70],
  ['Wanjiru M.', 'KE', 1000000, 9.6, 45, 57],
  ['Yusuf D.', 'NG', 1000000, 9.1, 30, 55],
  ['Segun T.', 'NG', 500000, 8.7, 26, 62],
  ['Oluwaseun P.', 'NG', 500000, 8.2, 58, 54],
].map(([name, country, size, gain, trades, winRate], i) => ({ rank: i + 1, name, country, size, gain, trades, winRate, profit: Math.round((size * gain) / 100) }))

// Deterministic equity series generator for charts.
export function equitySeries(start, days, drift = 0.0032, vol = 0.009, seed = 7) {
  let s = seed, eq = start
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const out = []
  const base = new Date('2026-10-01')
  for (let i = 0; i < days; i++) {
    eq = eq * (1 + drift + (rand() - 0.5) * 2 * vol)
    const d = new Date(base); d.setDate(base.getDate() + i)
    out.push({ day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), equity: Math.round(eq * 100) / 100, balance: Math.round((eq - (rand() - 0.5) * start * 0.004) * 100) / 100 })
  }
  return out
}

export const ACCOUNTS = [
  { id: 'CF208341', market: 'forex', plan: '2 Step', phase: 'Funded', size: 5000000, status: 'active', platform: 'MT5', series: equitySeries(5000000, 42, 0.0024, 0.008, 11), target: null, daily: 5, maxLoss: 10, split: 85, created: 'Sep 18, 2026' },
  { id: 'CF219904', market: 'crypto', plan: '1 Step', phase: 'Evaluation', size: 2500000, status: 'active', platform: 'Hyperliquid', series: equitySeries(2500000, 21, 0.0029, 0.01, 3), target: 10, daily: 4, maxLoss: 7, split: 80, created: 'Oct 21, 2026' },
  { id: 'CF201772', market: 'forex', plan: '2 Step', phase: 'Phase 2', size: 1000000, status: 'active', platform: 'MT5', series: equitySeries(1000000, 16, 0.0016, 0.007, 5), target: 5, daily: 5, maxLoss: 10, split: 80, created: 'Oct 27, 2026' },
  { id: 'CF226015', market: 'crypto', plan: '2 Step', phase: 'Phase 1', size: 5000000, status: 'active', platform: 'Hyperliquid', series: equitySeries(5000000, 9, 0.0041, 0.012, 21), target: 8, daily: 5, maxLoss: 10, split: 80, created: 'Nov 4, 2026' },
  { id: 'CF188120', market: 'crypto', plan: '1 Step', phase: 'Breached', size: 500000, status: 'breached', platform: 'Hyperliquid', series: equitySeries(500000, 12, -0.006, 0.012, 9), target: null, daily: 3, maxLoss: 6, split: 70, created: 'Aug 2, 2026' },
]

export const WITHDRAWALS = [
  { id: 'PO7781', account: 'CF208341', amount: 428050, method: 'Bank transfer · GTBank', status: 'Paid', date: 'Nov 11, 2026' },
  { id: 'PO7614', account: 'CF208341', amount: 312000, method: 'USDT (TRC20)', status: 'Paid', date: 'Oct 28, 2026' },
  { id: 'PO7790', account: 'CF208341', amount: 125000, method: 'Bank transfer · GTBank', status: 'In review', date: 'Nov 13, 2026' },
]

export const CERTIFICATES = [
  { id: 'CERT240915', title: 'Funded Trader', sub: '2 Step · ₦5,000,000', date: 'Sep 30, 2026', kind: 'funded' },
  { id: 'CERT241102', title: 'Payout', sub: '₦428,050.00', date: 'Nov 11, 2026', kind: 'payout' },
  { id: 'CERT241028', title: 'Payout', sub: '₦312,000.00', date: 'Oct 28, 2026', kind: 'payout' },
  { id: 'CERT241020', title: 'Phase 1 Passed', sub: '2 Step · ₦1,000,000', date: 'Oct 20, 2026', kind: 'phase' },
]

export const NOTIFICATIONS = [
  { id: 1, type: 'payout', title: 'Payout request received', body: 'Your ₦125,000 request on CF208341 is in review. Typical review is under 24 hours.', time: '12 min ago', unread: true },
  { id: 2, type: 'phase', title: 'Phase 1 passed', body: 'CF201772 hit the 8% target. Your Phase 2 credentials are ready.', time: '2 days ago', unread: true },
  { id: 3, type: 'risk', title: 'Daily loss at 70%', body: 'CF219904 is at 2.8% of its 4% daily limit. Limit resets at 00:00 WAT.', time: '3 days ago', unread: false },
  { id: 4, type: 'kyc', title: 'KYC approved', body: 'Your identity verification is complete. Withdrawals are now unlocked.', time: 'Oct 2', unread: false },
  { id: 5, type: 'system', title: 'Scheduled maintenance', body: 'MT5 servers will restart Saturday 22:00 to 22:30 WAT. Open trades are not affected.', time: 'Sep 29', unread: false },
]

export const REFERRALS = [
  { user: 'ad***@gmail.com', plan: '2 Step ₦5M', commission: 12900, date: 'Nov 10', status: 'Approved' },
  { user: 'ke***@yahoo.com', plan: '1 Step ₦2.5M', commission: 8400, date: 'Nov 7', status: 'Approved' },
  { user: 'fo***@gmail.com', plan: '1 Step ₦1M', commission: 9500, date: 'Nov 3', status: 'Pending' },
  { user: 'ol***@proton.me', plan: '2 Step ₦10M', commission: 23900, date: 'Oct 29', status: 'Approved' },
]

// Markets offered on every account.
export const MARKETS = {
  forex: [
    ['EURUSD', ['eu', 'us'], '1.0842', 0.12], ['GBPUSD', ['gb', 'us'], '1.2711', -0.08], ['USDJPY', ['us', 'jp'], '153.42', 0.21],
    ['AUDUSD', ['au', 'us'], '0.6518', -0.15], ['USDCAD', ['us', 'ca'], '1.3962', 0.06], ['USDCHF', ['us', 'ch'], '0.8814', -0.04],
    ['GBPJPY', ['gb', 'jp'], '195.03', 0.33], ['NZDUSD', ['nz', 'us'], '0.5904', 0.09],
  ],
  crypto: [
    ['BTC', 'btc', '91,284.5', 2.41], ['ETH', 'eth', '3,412.8', 1.92], ['HYPE', 'hype', '38.52', 6.3], ['SOL', 'sol', '214.66', 4.1],
    ['XRP', 'xrp', '1.1284', 3.2], ['BNB', 'bnb', '642.10', 0.88], ['DOGE', 'doge', '0.3921', 5.6], ['AVAX', 'avax', '41.20', -0.6],
  ],
  metals: [['XAUUSD', 'Gold', '2,684.10', 0.58], ['XAGUSD', 'Silver', '31.42', 0.92], ['US30', 'Dow Jones', '43,910', -0.31], ['NAS100', 'Nasdaq 100', '20,844', 0.44]],
}
