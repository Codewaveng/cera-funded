// Cera Funded marketing designs: social posts, story, X banner and website promo banners.
// Writes SVG + PNG to public/brand/marketing/. Run: npm run marketing
// Uses the coin/flag/platform assets already in public/brand/ (see scripts/copy-icons.mjs).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const PUB = join(process.cwd(), 'public', 'brand')
const OUT = join(PUB, 'marketing')
mkdirSync(OUT, { recursive: true })

const C = { g300: '#6BE3A2', g400: '#2FD07D', g500: '#0FB863', g600: '#079650', g700: '#077842', g900: '#094E2F', g950: '#032B19', lime: '#C8F542', ink: '#0A1510', ink3: '#4A5650', ink4: '#7A857F', line: '#E7ECE9', mist: '#F6F8F7' }
const F = "Geist, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif"
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

const uri = (rel) => {
  const buf = readFileSync(join(PUB, rel))
  const mime = rel.endsWith('.svg') ? 'image/svg+xml' : 'image/png'
  return `data:${mime};base64,${buf.toString('base64')}`
}
const img = (rel, x, y, w, h = w, extra = '') => `<image href="${uri(rel)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" ${extra}/>`
const coin = (c, x, y, s) => img(`coins/${c}.svg`, x, y, s)
const flag = (f, x, y, s) => img(`flags/${f}.svg`, x, y, s)
const pair = (a, b, x, y, s) => `${flag(a, x, y, s)}<circle cx="${x + s * 0.55 + s / 2}" cy="${y + s / 2}" r="${s / 2 + 3}" fill="#fff"/>${flag(b, x + s * 0.55, y, s)}`

const markInner = (stroke = '#fff', dot = C.lime) => `<path d="M42.6 21.4 A15 15 0 1 0 42.6 42.6" fill="none" stroke="${stroke}" stroke-width="7" stroke-linecap="round"/><circle cx="46.5" cy="32" r="4.2" fill="${dot}"/>`
const markTile = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g400}"/><stop offset="1" stop-color="${C.g700}"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#${id})"/>${markInner()}`
const logo = (x, y, s = 1, dark = true, id = 'lg') => `<g transform="translate(${x} ${y}) scale(${s})">${markTile(id)}<text x="80" y="44" font-family="${F}" font-size="38" font-weight="700" letter-spacing="-1.4" fill="${dark ? '#fff' : C.ink}">cera <tspan font-weight="400" fill="${dark ? C.g300 : C.g600}">funded</tspan></text></g>`

const darkBg = (w, h, id) => `
  <defs>
    <linearGradient id="${id}bg" x1="0" y1="0" x2="${w}" y2="${h}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g950}"/><stop offset="1" stop-color="#05391F"/></linearGradient>
    <radialGradient id="${id}glow" cx=".8" cy=".15" r=".7"><stop offset="0" stop-color="${C.g500}" stop-opacity=".55"/><stop offset="1" stop-color="${C.g500}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}glow2" cx=".1" cy=".95" r=".6"><stop offset="0" stop-color="${C.lime}" stop-opacity=".18"/><stop offset="1" stop-color="${C.lime}" stop-opacity="0"/></radialGradient>
    <pattern id="${id}dots" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="#fff" fill-opacity=".08"/></pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#${id}bg)"/><rect width="${w}" height="${h}" fill="url(#${id}dots)"/>
  <rect width="${w}" height="${h}" fill="url(#${id}glow)"/><rect width="${w}" height="${h}" fill="url(#${id}glow2)"/>`

const lightBg = (w, h, id) => `
  <defs>
    <pattern id="${id}grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="${C.line}" stroke-width="1.2"/></pattern>
    <radialGradient id="${id}glow" cx=".85" cy=".1" r=".75"><stop offset="0" stop-color="${C.g400}" stop-opacity=".3"/><stop offset="1" stop-color="${C.g400}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#fff"/><rect width="${w}" height="${h}" fill="url(#${id}grid)" opacity=".8"/><rect width="${w}" height="${h}" fill="url(#${id}glow)"/>`

const curve = (x0, y0, w, h, n = 34, seed = 1.3) => {
  const pts = []; let y = y0 + h * 0.85
  for (let i = 0; i <= n; i++) { y -= (h * 0.7) / n + Math.sin(i * seed) * h * 0.05; pts.push([x0 + (i * w) / n, Math.max(y0, Math.min(y0 + h, y))]) }
  return pts
}
const pathD = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
const pill = (x, y, w, h, fill, text, color, size = 26, weight = 600, stroke = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" ${stroke}/><text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" text-anchor="middle" font-family="${F}" font-size="${size}" font-weight="${weight}" fill="${color}">${esc(text)}</text>`
const platforms = (x, y, h = 40, white = true) => `${img(white ? 'partners/metatrader5-white.png' : 'partners/metatrader5.svg', x, y, h * 5.8, h)}${img(white ? 'partners/ctrader-logo-light.svg' : 'partners/ctrader-logo-dark.svg', x + h * 6.4, y - h * 0.25, h * 4.2, h * 1.5)}${img(white ? 'partners/hyperliquid-logo-light.svg' : 'partners/hyperliquid-logo-dark.svg', x + h * 11.1, y + h * 0.08, h * 3.6, h * 0.84)}`

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
const D = {}

/* 1. Launch post, 1080x1080 */
{
  const orbit = [['btc', 760, 250, 120], ['eth', 905, 430, 92], ['sol', 640, 470, 78], ['usdt', 870, 640, 70], ['xrp', 700, 700, 60]]
  D['ig-launch'] = [1080, 1080, `${darkBg(1080, 1080, 'a')}
    ${logo(72, 72, 1, true, 'a1')}
    ${pill(820, 74, 188, 56, C.lime, 'NOW LIVE', C.ink, 22, 700)}
    <circle cx="800" cy="480" r="300" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2"/>
    <circle cx="800" cy="480" r="200" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2" stroke-dasharray="6 10"/>
    ${orbit.map(([c, x, y, s]) => `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 2 + 10}" fill="#fff" fill-opacity=".06"/>${coin(c, x, y, s)}`).join('')}
    ${pair('eu', 'us', 610, 260, 70)}
    <text x="72" y="380" font-family="${F}" font-size="40" font-weight="500" fill="${C.g300}">Get funded up to</text>
    <text x="68" y="500" font-family="${F}" font-size="124" font-weight="800" letter-spacing="-6" fill="#fff">₦10M</text>
    <text x="72" y="580" font-family="${F}" font-size="40" font-weight="600" fill="#fff">Trade forex &amp; crypto.</text>
    <text x="72" y="632" font-family="${F}" font-size="40" font-weight="600" fill="${C.lime}">Keep up to 90%.</text>
    ${pill(72, 690, 150, 54, 'rgba(255,255,255,.08)', '1 Step', '#fff', 24, 600, 'stroke="rgba(255,255,255,.18)" stroke-width="2"')}
    ${pill(236, 690, 150, 54, 'rgba(255,255,255,.08)', '2 Step', '#fff', 24, 600, 'stroke="rgba(255,255,255,.18)" stroke-width="2"')}
    ${pill(400, 690, 150, 54, 'rgba(255,255,255,.08)', 'Instant', '#fff', 24, 600, 'stroke="rgba(255,255,255,.18)" stroke-width="2"')}
    <rect x="72" y="800" width="936" height="1.5" fill="#fff" fill-opacity=".14"/>
    <text x="72" y="870" font-family="${F}" font-size="26" fill="#fff" fill-opacity=".6">Challenges from</text>
    <text x="72" y="930" font-family="${F}" font-size="56" font-weight="700" fill="#fff">₦9,500</text>
    ${platforms(440, 856, 36)}
    <text x="72" y="1022" font-family="${F}" font-size="24" font-weight="600" fill="${C.g300}">cerafunded.com</text>
    <text x="1008" y="1022" text-anchor="end" font-family="${F}" font-size="18" fill="#fff" fill-opacity=".4">Simulated accounts. Trading involves risk.</text>`]
}

/* 2. Markets post, 1080x1080 (light) */
{
  const tiles = [
    ['EURUSD', 'pair', ['eu', 'us'], '1.0842', '+0.12%'], ['BTCUSD', 'coin', 'btc', '91,284', '+2.41%'], ['XAUUSD', 'gold', null, '2,684.1', '+0.58%'],
    ['ETHUSD', 'coin', 'eth', '3,412.8', '+1.92%'], ['GBPJPY', 'pair', ['gb', 'jp'], '195.03', '+0.33%'], ['SOLUSD', 'coin', 'sol', '214.66', '+4.10%'],
  ]
  const tile = ([s, kind, ic, p, ch], i) => {
    const x = 72 + (i % 3) * 318, y = 470 + Math.floor(i / 3) * 236
    const icon = kind === 'coin' ? coin(ic, x + 28, y + 28, 64) : kind === 'pair' ? pair(ic[0], ic[1], x + 28, y + 30, 58) : `<circle cx="${x + 60}" cy="${y + 60}" r="32" fill="url(#gold)"/><text x="${x + 60}" y="${y + 69}" text-anchor="middle" font-family="${F}" font-size="24" font-weight="700" fill="#fff">Au</text>`
    const pts = curve(x + 28, y + 150, 240, 48, 16, 1.1 + i)
    return `<rect x="${x}" y="${y}" width="300" height="216" rx="28" fill="#fff" stroke="${C.line}" stroke-width="2"/>${icon}
      <text x="${x + 272}" y="${y + 56}" text-anchor="end" font-family="${F}" font-size="22" font-weight="600" fill="${C.g600}">${ch}</text>
      <text x="${x + 28}" y="${y + 128}" font-family="${F}" font-size="30" font-weight="700" fill="${C.ink}">${s}</text>
      <path d="${pathD(pts)}" fill="none" stroke="${C.g500}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  D['ig-markets'] = [1080, 1080, `${lightBg(1080, 1080, 'b')}
    <defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6D365"/><stop offset="1" stop-color="#C99A1E"/></linearGradient></defs>
    ${logo(72, 72, 0.9, false, 'b1')}
    ${pill(762, 76, 246, 52, C.ink, 'FOREX + CRYPTO', '#fff', 20, 700)}
    <text x="72" y="270" font-family="${F}" font-size="92" font-weight="800" letter-spacing="-4" fill="${C.ink}">Forex and crypto.</text>
    <text x="72" y="372" font-family="${F}" font-size="92" font-weight="800" letter-spacing="-4" fill="${C.g600}">One naira account.</text>
    <text x="72" y="430" font-family="${F}" font-size="28" fill="${C.ink3}">40+ FX pairs · gold &amp; indices · 30+ crypto pairs, 24/7</text>
    ${tiles.map(tile).join('')}
    <text x="72" y="1016" font-family="${F}" font-size="24" font-weight="600" fill="${C.ink}">cerafunded.com</text>
    ${platforms(560, 994, 30, false)}`]
}

/* 3. Payout certificate post, 1080x1350 (template, sample values) */
{
  const pts = curve(120, 760, 840, 220, 40, 1.6)
  D['ig-payout'] = [1080, 1350, `${darkBg(1080, 1350, 'c')}
    <rect x="60" y="60" width="960" height="1230" rx="40" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>
    <rect x="84" y="84" width="912" height="1182" rx="30" fill="none" stroke="${C.lime}" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="2 8"/>
    ${logo(120, 130, 1, true, 'c1')}
    ${pill(820, 136, 140, 46, 'rgba(255,255,255,.1)', 'SAMPLE', '#fff', 18, 700)}
    <text x="120" y="330" font-family="${F}" font-size="28" font-weight="600" letter-spacing="6" fill="${C.lime}">PAYOUT CERTIFICATE</text>
    <text x="114" y="470" font-family="${F}" font-size="136" font-weight="800" letter-spacing="-6" fill="#fff">₦842,600</text>
    <text x="120" y="540" font-family="${F}" font-size="36" fill="#fff" fill-opacity=".75">paid to <tspan font-weight="700" fill="#fff" fill-opacity="1">Tunde A.</tspan> · 2 Step ₦10M</text>
    <text x="120" y="600" font-family="${F}" font-size="30" fill="${C.g300}">Bank transfer · reviewed in 6h 12m · 85% split</text>
    <path d="${pathD(pts)} L960 1000 L120 1000 Z" fill="${C.g500}" fill-opacity=".18"/>
    <path d="${pathD(pts)}" fill="none" stroke="${C.g400}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="14" fill="${C.lime}" stroke="${C.g700}" stroke-width="5"/>
    ${coin('btc', 760, 400, 64)}${pair('eu', 'us', 836, 404, 56)}${coin('eth', 896, 400, 64)}
    <text x="120" y="1100" font-family="${F}" font-size="24" fill="#fff" fill-opacity=".5">Certificate ID</text>
    <text x="120" y="1140" font-family="${F}" font-size="30" font-weight="600" fill="#fff">CERT2611108426</text>
    <text x="960" y="1100" text-anchor="end" font-family="${F}" font-size="24" fill="#fff" fill-opacity=".5">Date</text>
    <text x="960" y="1140" text-anchor="end" font-family="${F}" font-size="30" font-weight="600" fill="#fff">Nov 10, 2026</text>
    <text x="540" y="1230" text-anchor="middle" font-family="${F}" font-size="22" fill="#fff" fill-opacity=".45">Verify at cerafunded.com/verify · Simulated trading account</text>`]
}

/* 4. Plans / price list post, 1080x1350 */
{
  const rows = [['₦200K', '₦9,500', '₦11,500', '₦24,000'], ['₦500K', '₦18,500', '₦22,500', '₦52,000'], ['₦1M', '₦32,000', '₦39,000', '₦95,000'], ['₦2.5M', '₦69,000', '₦84,000', '₦219,000'], ['₦5M', '₦129,000', '₦157,000', '₦419,000'], ['₦10M', '₦239,000', '₦289,000', '₦799,000']]
  const cx = [120, 420, 640, 860]
  D['ig-plans'] = [1080, 1350, `${lightBg(1080, 1350, 'd')}
    ${logo(72, 72, 0.9, false, 'd1')}
    <text x="72" y="260" font-family="${F}" font-size="88" font-weight="800" letter-spacing="-4" fill="${C.ink}">Pick your account.</text>
    <text x="72" y="320" font-family="${F}" font-size="30" fill="${C.ink3}">All prices in naira · one time fee · forex + crypto</text>
    <defs><clipPath id="tbl"><rect x="60" y="380" width="960" height="760" rx="36"/></clipPath></defs>
    <g clip-path="url(#tbl)">
    <rect x="60" y="380" width="960" height="760" fill="#fff"/>
    <rect x="60" y="380" width="960" height="100" fill="${C.ink}"/>
    ${['Account', '2 Step', '1 Step', 'Instant'].map((h, i) => `<text x="${cx[i]}" y="443" ${i ? 'text-anchor="middle"' : ''} font-family="${F}" font-size="28" font-weight="700" fill="${i === 1 ? C.lime : '#fff'}">${h}</text>`).join('')}
    ${rows.map((r, j) => `<rect x="60" y="${480 + j * 110}" width="960" height="110" fill="${j % 2 ? '#fff' : C.mist}"/>${j === 5 ? '' : `<rect x="60" y="${590 + j * 110}" width="960" height="1.5" fill="${C.line}"/>`}
      ${r.map((v, i) => `<text x="${cx[i]}" y="${546 + j * 110}" ${i ? 'text-anchor="middle"' : ''} font-family="${F}" font-size="${i ? 34 : 38}" font-weight="${i === 0 ? 800 : i === 1 ? 700 : 500}" fill="${i === 1 ? C.g600 : C.ink}">${v}</text>`).join('')}`).join('')}
    </g>
    <rect x="60" y="380" width="960" height="760" rx="36" fill="none" stroke="${C.line}" stroke-width="2"/>
    ${pill(72, 1190, 420, 74, C.g500, 'Get funded →', '#fff', 30, 700)}
    <text x="1008" y="1220" text-anchor="end" font-family="${F}" font-size="26" fill="${C.ink3}">Up to 90% profit split</text>
    <text x="1008" y="1258" text-anchor="end" font-family="${F}" font-size="26" fill="${C.ink3}">Fee refunded on first payout</text>`]
}

/* 5. Story promo, 1080x1920 */
{
  D['ig-story-promo'] = [1080, 1920, `${darkBg(1080, 1920, 'e')}
    ${logo(80, 120, 1.1, true, 'e1')}
    ${coin('btc', 700, 300, 220)}${coin('eth', 820, 580, 150)}${coin('sol', 600, 640, 110)}${pair('eu', 'us', 140, 1520, 90)}${coin('usdt', 800, 1500, 110)}
    <text x="80" y="740" font-family="${F}" font-size="44" font-weight="600" letter-spacing="4" fill="${C.g300}">LAUNCH OFFER</text>
    <text x="70" y="1020" font-family="${F}" font-size="300" font-weight="800" letter-spacing="-16" fill="#fff">20%</text>
    <text x="84" y="1105" font-family="${F}" font-size="72" font-weight="700" fill="#fff">off every challenge</text>
    <rect x="80" y="1160" width="920" height="170" rx="36" fill="${C.lime}"/>
    <rect x="96" y="1176" width="888" height="138" rx="26" fill="none" stroke="${C.ink}" stroke-width="3" stroke-dasharray="12 10"/>
    <text x="140" y="1262" font-family="${F}" font-size="34" font-weight="600" fill="${C.ink}">Use code</text>
    <text x="940" y="1272" text-anchor="end" font-family="${F}" font-size="76" font-weight="800" letter-spacing="2" fill="${C.ink}">CERA20</text>
    <text x="80" y="1420" font-family="${F}" font-size="40" fill="#fff" fill-opacity=".75">Naira accounts up to ₦10M · forex + crypto</text>
    ${pill(80, 1700, 920, 120, '#fff', 'Swipe up · cerafunded.com', C.ink, 44, 700)}`]
}

/* 6. Website promo banner, 2400x600 + mobile 1080x720 */
{
  const pts = curve(1560, 140, 760, 300, 30, 1.4)
  D['web-promo'] = [2400, 600, `${darkBg(2400, 600, 'f')}
    <path d="${pathD(pts)} L2320 470 L1560 470 Z" fill="${C.g500}" fill-opacity=".16"/>
    <path d="${pathD(pts)}" fill="none" stroke="${C.g400}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="14" fill="${C.lime}" stroke="${C.g700}" stroke-width="5"/>
    ${coin('btc', 1500, 70, 110)}${coin('eth', 2190, 360, 96)}${pair('eu', 'us', 1880, 420, 70)}${coin('sol', 1700, 400, 80)}
    ${pill(120, 110, 300, 64, C.lime, 'LAUNCH OFFER', C.ink, 26, 800)}
    <text x="116" y="320" font-family="${F}" font-size="150" font-weight="800" letter-spacing="-7" fill="#fff">20% off</text>
    <text x="120" y="400" font-family="${F}" font-size="52" font-weight="600" fill="#fff">every naira challenge, forex &amp; crypto</text>
    <text x="120" y="480" font-family="${F}" font-size="40" fill="${C.g300}">Use code <tspan font-weight="800" fill="${C.lime}">CERA20</tspan> at checkout · accounts up to ₦10M</text>
    ${pill(440, 110, 260, 64, 'rgba(255,255,255,.08)', 'Ends Nov 30', '#fff', 28, 600, 'stroke="rgba(255,255,255,.2)" stroke-width="2"')}`]
  D['web-promo-mobile'] = [1080, 720, `${darkBg(1080, 720, 'g')}
    ${coin('btc', 780, 60, 200)}${coin('eth', 900, 300, 120)}${pair('eu', 'us', 700, 330, 80)}
    ${pill(72, 80, 280, 60, C.lime, 'LAUNCH OFFER', C.ink, 24, 800)}
    <text x="66" y="320" font-family="${F}" font-size="150" font-weight="800" letter-spacing="-7" fill="#fff">20% off</text>
    <text x="72" y="400" font-family="${F}" font-size="44" font-weight="600" fill="#fff">every naira challenge</text>
    <text x="72" y="460" font-family="${F}" font-size="36" fill="${C.g300}">Forex + crypto · up to ₦10M</text>
    <rect x="72" y="530" width="560" height="110" rx="26" fill="none" stroke="${C.lime}" stroke-width="3" stroke-dasharray="10 8"/>
    <text x="110" y="600" font-family="${F}" font-size="30" fill="#fff" fill-opacity=".7">Code</text>
    <text x="600" y="606" text-anchor="end" font-family="${F}" font-size="58" font-weight="800" fill="${C.lime}">CERA20</text>`]
}

/* 7. X / LinkedIn header, 1500x500 */
{
  const pts = curve(880, 120, 560, 240, 28, 1.2)
  D['x-banner'] = [1500, 500, `${darkBg(1500, 500, 'h')}
    <path d="${pathD(pts)} L1440 400 L880 400 Z" fill="${C.g500}" fill-opacity=".16"/>
    <path d="${pathD(pts)}" fill="none" stroke="${C.g400}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
    ${coin('btc', 1300, 40, 100)}${coin('eth', 1390, 330, 74)}${pair('eu', 'us', 940, 360, 56)}${coin('sol', 1120, 380, 60)}
    <text x="460" y="200" font-family="${F}" font-size="66" font-weight="800" letter-spacing="-3" fill="#fff">Get funded in naira.</text>
    <text x="462" y="262" font-family="${F}" font-size="32" fill="${C.g300}">Forex + crypto · up to ₦10M · up to 90% split</text>
    ${platforms(462, 320, 34)}`]
}

/* 8. Square avatar for socials, 800x800 */
D['avatar'] = [800, 800, `<defs><linearGradient id="av" x1="0" y1="0" x2="800" y2="800" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g400}"/><stop offset="1" stop-color="${C.g700}"/></linearGradient></defs>
  <rect width="800" height="800" fill="url(#av)"/><g transform="translate(160 160) scale(7.5)">${markInner()}</g>`]

for (const [name, [w, h, body]] of Object.entries(D)) {
  const s = svg(w, h, body)
  writeFileSync(join(OUT, `${name}.svg`), s)
  await sharp(Buffer.from(s), { density: 144 }).resize(w, h).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`))
}
console.log('Marketing designs written:', Object.keys(D).join(', '))
