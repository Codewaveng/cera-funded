// Copies third-party logo/icon SVGs from npm packages into public/brand/ so the site serves them locally.
//  - coins:  cryptocurrency-icons (CC0)
//  - flags:  circle-flags (MIT)
//  - logos:  simple-icons (CC0) — brand colour applied as fill
// Platform logos (MT5, cTrader) in public/brand/partners/ come from the official MetaQuotes and Spotware media kits.
// Run: node scripts/copy-icons.mjs
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as si from 'simple-icons'

const root = process.cwd()
const nm = (...p) => join(root, 'node_modules', ...p)
const out = (...p) => join(root, 'public', 'brand', ...p)
for (const d of ['coins', 'flags', 'logos']) mkdirSync(out(d), { recursive: true })

const COINS = ['btc', 'eth', 'sol', 'xrp', 'bnb', 'usdt', 'usdc', 'doge', 'ada', 'ltc', 'trx', 'link', 'avax', 'dot', 'matic', 'paxg']
for (const c of COINS) copyFileSync(nm('cryptocurrency-icons', 'svg', 'color', `${c}.svg`), out('coins', `${c}.svg`))

const FLAGS = ['ng', 'gh', 'ke', 'za', 'in', 'br', 'sg', 'us', 'gb', 'jp', 'au', 'ca', 'ch', 'nz', 'cm', 'ug', 'eg', 'cn', 'hk', 'mx', 'se', 'no']
for (const f of FLAGS) copyFileSync(nm('circle-flags', 'flags', `${f}.svg`), out('flags', `${f}.svg`))
copyFileSync(nm('circle-flags', 'flags', 'european_union.svg'), out('flags', 'eu.svg'))
copyFileSync(nm('cryptocurrency-icons', 'svg', 'color', 'gold.svg'), out('coins', 'xau.svg'))

const LOGOS = {
  visa: si.siVisa, mastercard: si.siMastercard, tether: si.siTether, bitcoin: si.siBitcoin,
  x: si.siX, telegram: si.siTelegram, whatsapp: si.siWhatsapp, instagram: si.siInstagram,
  discord: si.siDiscord, tiktok: si.siTiktok, youtube: si.siYoutube,
  appstore: si.siAppstore, googleplay: si.siGoogleplay, apple: si.siApple, android: si.siAndroid, tradingview: si.siTradingview,
}
for (const [name, icon] of Object.entries(LOGOS)) {
  writeFileSync(out('logos', `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#${icon.hex}"><title>${icon.title}</title><path d="${icon.path}"/></svg>\n`)
}
console.log('copied', COINS.length, 'coins,', FLAGS.length, 'flags,', Object.keys(LOGOS).length, 'logos')
