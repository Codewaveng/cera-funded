// Cera Funded brand kit generator.
// Writes every SVG in public/brand/ and rasterises the PNG sizes with sharp.
// Run: npm run brand
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const OUT = join(process.cwd(), 'public', 'brand')
const ICONS = join(OUT, 'icons')
mkdirSync(ICONS, { recursive: true })

const C = {
  g300: '#6BE3A2', g400: '#2FD07D', g500: '#0FB863', g600: '#079650', g700: '#077842', g950: '#032B19',
  lime: '#C8F542', ink: '#0A1510', ink3: '#4A5650', line: '#E7ECE9', mist: '#F6F8F7', white: '#FFFFFF',
}
const FONT = "Geist, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif"

// The mark: an open "C" ring with a lime price-point in its mouth.
const markInner = (stroke = C.white, dot = C.lime) => `
  <path d="M42.6 21.4 A15 15 0 1 0 42.6 42.6" fill="none" stroke="${stroke}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="46.5" cy="32" r="4.2" fill="${dot}"/>`

const markTile = (id = 'cg') => `
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.g400}"/><stop offset="1" stop-color="${C.g700}"/>
    </linearGradient>
    <linearGradient id="${id}s" x1="32" y1="0" x2="32" y2="34" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#${id})"/>
  <rect width="64" height="34" rx="16" fill="url(#${id}s)"/>
  ${markInner()}`

const svg = (w, h, body, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" ${extra}>${body}</svg>`

const files = {}

files['mark.svg'] = svg(64, 64, markTile())
files['favicon.svg'] = files['mark.svg']
files['mark-mono-ink.svg'] = svg(64, 64, `<rect width="64" height="64" rx="16" fill="${C.ink}"/>${markInner(C.white, C.g400)}`)
files['mark-outline.svg'] = svg(64, 64, markInner(C.g500, C.g500))

const wordmark = (ink, sub) => `
  <g transform="translate(0,4)">${markTile('wm')}</g>
  <text x="80" y="44" font-family="${FONT}" font-size="38" font-weight="700" letter-spacing="-1.4" fill="${ink}">cera</text>
  <text x="168" y="44" font-family="${FONT}" font-size="38" font-weight="400" letter-spacing="-1.2" fill="${sub}">funded</text>`
files['logo.svg'] = svg(300, 72, wordmark(C.ink, C.g600))
files['logo-on-dark.svg'] = svg(300, 72, wordmark(C.white, C.g300))

// Brand icon set: 24px grid, 1.75 stroke, rounded joins, one lime accent each.
const icon = (body) => svg(48, 48, `<rect width="48" height="48" rx="14" fill="${C.g500}" fill-opacity=".1"/>
  <g transform="translate(12 12)" fill="none" stroke="${C.g700}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</g>`)
const icons = {
  challenge: `<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/><circle cx="17" cy="17" r="3.2" fill="${C.lime}" stroke="${C.g700}"/>`,
  payout: `<rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10h19"/><circle cx="16.5" cy="14.5" r="1.8" fill="${C.lime}"/>`,
  shield: `<path d="M12 2.8 4.5 5.6v6c0 4.6 3.2 8.2 7.5 9.6 4.3-1.4 7.5-5 7.5-9.6v-6Z"/><path d="m8.8 12 2.3 2.3 4.3-4.6"/>`,
  bolt: `<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12Z" fill="${C.lime}" fill-opacity=".55"/>`,
  chart: `<path d="M3 20.5h18"/><path d="M5 16l4.5-5 3.5 3 6-7.5"/><circle cx="19" cy="6.5" r="1.9" fill="${C.lime}"/>`,
  scale: `<path d="M4 20V14"/><path d="M10 20V10"/><path d="M16 20V6"/><path d="M20.5 4.5 16 3l1 4.5" /><circle cx="4" cy="11" r="1.6" fill="${C.lime}"/>`,
  globe: `<circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8c2.6 2.6 3.8 5.7 3.8 9.2s-1.2 6.6-3.8 9.2c-2.6-2.6-3.8-5.7-3.8-9.2S9.4 5.4 12 2.8Z"/>`,
  support: `<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="2.8" y="13" width="4.4" height="6.5" rx="1.6"/><rect x="16.8" y="13" width="4.4" height="6.5" rx="1.6" fill="${C.lime}" fill-opacity=".6"/>`,
}
for (const [k, v] of Object.entries(icons)) files[`icons/${k}.svg`] = icon(v)

// OG image 1200x630
const curve = (() => {
  let y = 430, pts = []
  const rnd = (i) => Math.sin(i * 1.7) * 18 + Math.cos(i * 0.6) * 12
  for (let i = 0; i <= 30; i++) { y -= 7 + rnd(i) * 0.6; pts.push([700 + i * 15.5, Math.max(170, y)]) }
  return pts
})()
const curveD = curve.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
const last = curve[curve.length - 1]
files['og-image.svg'] = svg(1200, 630, `
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${C.line}" stroke-width="1"/></pattern>
    <radialGradient id="halo" cx="0.85" cy="0.2" r="0.7"><stop offset="0" stop-color="${C.g400}" stop-opacity=".28"/><stop offset="1" stop-color="${C.g400}" stop-opacity="0"/></radialGradient>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.g500}" stop-opacity=".28"/><stop offset="1" stop-color="${C.g500}" stop-opacity="0"/></linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#fff"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#halo)"/>
  <rect width="760" height="630" fill="url(#fade)"/>
  <path d="${curveD} L${last[0]} 520 L700 520 Z" fill="url(#area)"/>
  <path d="${curveD}" fill="none" stroke="${C.g500}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${last[0]}" cy="${last[1]}" r="10" fill="${C.lime}" stroke="${C.g700}" stroke-width="4"/>
  <g transform="translate(80 80) scale(1.25)">${markTile('og')}</g>
  <text x="178" y="128" font-family="${FONT}" font-size="40" font-weight="700" letter-spacing="-1.4" fill="${C.ink}">cera <tspan font-weight="400" fill="${C.g600}">funded</tspan></text>
  <text x="80" y="300" font-family="${FONT}" font-size="72" font-weight="700" letter-spacing="-3" fill="${C.ink}">Trade forex &amp; crypto.</text>
  <text x="80" y="384" font-family="${FONT}" font-size="72" font-weight="700" letter-spacing="-3" fill="${C.g600}">Get funded in naira.</text>
  <text x="80" y="450" font-family="${FONT}" font-size="28" fill="${C.ink3}">Naira accounts from ₦200K to ₦10M · up to 90% split.</text>
  <g font-family="${FONT}" font-size="22" font-weight="600">
    <rect x="80" y="500" width="150" height="48" rx="24" fill="${C.ink}"/><text x="155" y="531" text-anchor="middle" fill="#fff">1 Step</text>
    <rect x="244" y="500" width="150" height="48" rx="24" fill="#fff" stroke="${C.line}" stroke-width="2"/><text x="319" y="531" text-anchor="middle" fill="${C.ink}">2 Step</text>
    <rect x="408" y="500" width="150" height="48" rx="24" fill="#fff" stroke="${C.line}" stroke-width="2"/><text x="483" y="531" text-anchor="middle" fill="${C.ink}">Instant</text>
  </g>
  <g transform="translate(900 470)">
    <rect width="220" height="86" rx="18" fill="#fff" stroke="${C.line}" stroke-width="2"/>
    <text x="22" y="34" font-family="${FONT}" font-size="17" fill="${C.ink3}">Payout approved</text>
    <text x="22" y="66" font-family="${FONT}" font-size="28" font-weight="700" fill="${C.ink}">+₦842,600</text>
  </g>`)

// Social banner (X / LinkedIn header) 1500x500
files['banner.svg'] = svg(1500, 500, `
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1500" y2="500" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.g950}"/><stop offset="1" stop-color="${C.g700}"/></linearGradient>
  <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="#fff" fill-opacity=".09"/></pattern></defs>
  <rect width="1500" height="500" fill="url(#bg)"/><rect width="1500" height="500" fill="url(#dots)"/>
  <circle cx="1240" cy="250" r="190" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2"/>
  <circle cx="1240" cy="250" r="130" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
  <g transform="translate(1160 170) scale(2.5)">${markInner(C.white, C.lime)}</g>
  <text x="420" y="240" font-family="${FONT}" font-size="64" font-weight="700" letter-spacing="-2.4" fill="#fff">Get funded in naira.</text>
  <text x="420" y="310" font-family="${FONT}" font-size="30" fill="${C.g300}">Forex + crypto · up to ₦10M · up to 90% split</text>`)

for (const [name, content] of Object.entries(files)) writeFileSync(join(OUT, name), content.trim() + '\n')

const png = async (src, out, w, h = w, pad = 0, bg = null) => {
  let img = sharp(Buffer.from(files[src]), { density: 384 }).resize(w - pad * 2, h - pad * 2, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  if (pad || bg) img = img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: bg || { r: 0, g: 0, b: 0, alpha: 0 } })
  await img.png().toFile(join(OUT, out))
}
await png('favicon.svg', 'favicon-32.png', 32)
await png('favicon.svg', 'favicon-16.png', 16)
await png('mark.svg', 'apple-touch-icon.png', 180)
await png('mark.svg', 'icon-192.png', 192)
await png('mark.svg', 'icon-512.png', 512)
await png('logo.svg', 'logo.png', 1200, 288)
await png('og-image.svg', 'og-image.png', 1200, 630)
await png('banner.svg', 'banner.png', 1500, 500)
console.log('Brand kit written to', OUT, Object.keys(files).length, 'svg files')
