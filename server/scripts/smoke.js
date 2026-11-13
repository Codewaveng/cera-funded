// End to end check against a running API: node src/scripts/smoke.js [baseUrl]
const BASE = process.argv[2] || 'http://localhost:8080/api'
let cookie = ''
let failures = 0

async function call(method, path, body) {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined })
  const set = r.headers.get('set-cookie')
  if (set) cookie = set.split(';')[0]
  const data = await r.json().catch(() => ({}))
  return { status: r.status, data }
}
const ok = (cond, label, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? `  ${extra}` : ''}`); if (!cond) failures++ }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const email = `smoke${Date.now()}@example.com`
let r = await call('GET', '/health'); ok(r.data.ok, 'health', `prices=${r.data.prices}`)
r = await call('GET', '/markets'); ok(r.data.markets?.length > 5, 'markets from Hyperliquid', `${r.data.markets?.length} coins, BTC ${r.data.markets?.find((m) => m.coin === 'BTC')?.price}`)
r = await call('GET', '/markets/BTC/candles?interval=15m&count=50'); ok(r.data.candles?.length >= 40, 'BTC candles')
r = await call('POST', '/auth/signup', { firstName: 'Smoke', lastName: 'Test', email, password: 'password123' }); ok(r.status === 201, 'signup')
r = await call('GET', '/auth/me'); ok(r.data.user?.email === email, 'session cookie works')
r = await call('GET', '/quote?market=crypto&model=one-step&size=2500000&promo=CERA20'); ok(r.data.total === 76800, 'quote with CERA20', `total ₦${r.data.total}`)

r = await call('POST', '/checkout', { market: 'crypto', model: 'one-step', size: 2500000, promoCode: 'CERA20' }); ok(r.status === 201, 'checkout crypto')
r = await call('POST', `/checkout/${r.data.purchase.reference}/dev-confirm`); ok(r.data.account?.status === 'active', 'crypto account provisioned', r.data.account?.code)
const crypto = r.data.account?.code

r = await call('POST', `/accounts/${crypto}/orders`, { coin: 'BTC', side: 'long', type: 'market', margin: 300000, lev: 5 }); ok(r.data.filled, 'market long BTC', `@ ${r.data.price?.toFixed?.(1)}`)
r = await call('GET', `/accounts/${crypto}/trading`); const pos = r.data.positions?.[0]; ok(pos?.coin === 'BTC', 'position open', `qty ${pos?.qty?.toFixed(5)} uPnL ₦${Math.round(pos?.upnl || 0)}`)
r = await call('PATCH', `/accounts/${crypto}/positions/${pos?._id}`, { tp: pos.entry * 1.05, sl: pos.entry * 0.995 }); ok(r.data.position?.tp, 'set TP/SL on position')
r = await call('POST', `/accounts/${crypto}/orders`, { coin: 'ETH', side: 'short', type: 'limit', margin: 100000, lev: 5, price: 999999 }); ok(r.status === 201 && !r.data.filled, 'limit order rests')
r = await call('GET', `/accounts/${crypto}/trading`); ok(r.data.orders?.length === 1, 'open orders listed')
r = await call('DELETE', `/accounts/${crypto}/orders/${r.data.orders?.[0]?._id}`); ok(r.data.ok, 'cancel order')
r = await call('POST', `/accounts/${crypto}/orders`, { coin: 'BTC', side: 'long', type: 'market', margin: 99000000, lev: 5 }); ok(r.status === 400, 'oversized order blocked', r.data.error)
await wait(2500)
r = await call('POST', `/accounts/${crypto}/positions/${pos?._id}/close`); ok(typeof r.data.realized === 'number', 'close position', `realised ₦${Math.round(r.data.realized)}`)
r = await call('GET', `/accounts/${crypto}`); ok(r.data.account?.balance !== 2500000, 'balance updated after trade', `₦${Math.round(r.data.account?.balance)}`)

r = await call('POST', '/checkout', { market: 'forex', model: 'two-step', size: 1000000, platform: 'MT5' }); ok(r.status === 201, 'checkout forex')
r = await call('POST', `/checkout/${r.data.purchase.reference}/dev-confirm`); ok(['awaiting_link', 'active'].includes(r.data.account?.status), 'forex account created', `${r.data.account?.code} ${r.data.account?.status}`)
const fx = r.data.account?.code
r = await call('POST', `/accounts/${fx}/link-mt5`, { login: '87654321', investorPassword: 'readonly1', server: 'Exness-MT5Trial8' }); ok(r.status === 404, 'traders cannot link their own MT5')
r = await call('GET', `/accounts/${fx}/credentials`)
ok(r.data.login ? Boolean(r.data.password && r.data.server) : r.status === 200, 'forex MT5 login handed out', r.data.login ? `${r.data.server} ${r.data.login}` : '(pool empty, waiting for a demo)')
r = await call('GET', '/accounts'); ok(r.data.accounts?.length === 2, 'list accounts', r.data.accounts?.map((a) => `${a.code}:${a.market}:${a.phase}`).join(' '))
r = await call('GET', '/notifications'); ok(r.data.notifications?.length >= 2, 'notifications', `${r.data.notifications?.length}`)
r = await call('GET', '/affiliate'); ok(r.data.code, 'affiliate code', r.data.link)
r = await call('GET', '/verify/NOPE123'); ok(r.status === 404, 'certificate verify 404 for unknown id')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
