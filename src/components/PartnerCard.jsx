import { useEffect, useRef, useState } from 'react'
import { Download, ImagePlus, RotateCcw } from 'lucide-react'

// Partner announcement graphic: an admin or affiliate manager adds the partner's photo, name and code and gets the
// 1080x1080 "Say hello to ..." post, drawn on a canvas in the browser and downloaded as a PNG. Nothing is uploaded.
const W = 1080
const C = { ink: '#04110B', green: '#0FB863', mint: '#6BE3A2', lime: '#C8F542' }
const SANS = 'Satoshi, "Segoe UI", Arial, sans-serif'
const DISPLAY = SANS // the approved design uses Satoshi throughout

const MARK_SVG = (bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2FD07D"/><stop offset="1" stop-color="#077842"/></linearGradient><linearGradient id="s" x1="32" y1="0" x2="32" y2="34" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="${bg || 'url(#g)'}"/>${bg ? '' : '<rect width="64" height="34" rx="16" fill="url(#s)"/>'}<path d="M42.6 21.4 A15 15 0 1 0 42.6 42.6" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="46.5" cy="32" r="4.2" fill="#C8F542"/></svg>`
const loadImg = (src) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src })
const svgImg = (svg) => loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)

let fontsReady = null
function loadFonts() {
  if (!fontsReady) {
    fontsReady = Promise.race([
      Promise.all(['500 40px Satoshi', '700 20px Satoshi', '900 20px Satoshi'].map((f) => document.fonts.load(f).catch(() => null))),
      new Promise((r) => setTimeout(r, 2500)),
    ])
  }
  return fontsReady
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }
function spaced(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px` }

// wrap text made of [text, bold] runs to a width; returns lines of runs
function wrapRuns(ctx, runs, width, fonts) {
  const words = runs.flatMap(([t, b]) => t.split(/(\s+)/).filter(Boolean).map((w) => [w, b]))
  const lines = [[]]; let x = 0
  for (const [w, b] of words) {
    ctx.font = b ? fonts.bold : fonts.normal
    const ww = ctx.measureText(w).width
    if (x + ww > width && w.trim() && lines.at(-1).length) { lines.push([]); x = 0 }
    if (!lines.at(-1).length && !w.trim()) continue
    lines.at(-1).push([w, b]); x += ww
  }
  return lines
}

export async function drawPartnerCard(canvas, { photo, name, code, site, zoom = 1, posX = 50, posY = 50 }) {
  await loadFonts()
  const ctx = canvas.getContext('2d')
  canvas.width = W; canvas.height = W
  ctx.save()
  const [mark, darkMark] = await Promise.all([svgImg(MARK_SVG()), svgImg(MARK_SVG('#04110B'))])

  // background
  let g = ctx.createLinearGradient(0, 0, W, W)
  g.addColorStop(0, '#0a2417'); g.addColorStop(0.55, '#04110B'); g.addColorStop(1, '#020906')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, W)
  g = ctx.createRadialGradient(886, 410, 0, 886, 410, 620)
  g.addColorStop(0, 'rgba(15,184,99,.42)'); g.addColorStop(1, 'rgba(15,184,99,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, W)
  // faint chart grid, fading out from the photo side
  const grid = document.createElement('canvas'); grid.width = W; grid.height = W
  const gc = grid.getContext('2d')
  gc.strokeStyle = 'rgba(255,255,255,.07)'; gc.lineWidth = 1
  for (let v = 0; v <= W; v += 60) { gc.beginPath(); gc.moveTo(v + 0.5, 0); gc.lineTo(v + 0.5, W); gc.moveTo(0, v + 0.5); gc.lineTo(W, v + 0.5); gc.stroke() }
  gc.globalCompositeOperation = 'destination-in'
  const m = gc.createRadialGradient(756, 432, 0, 756, 432, 650)
  m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)')
  gc.fillStyle = m; gc.fillRect(0, 0, W, W)
  ctx.drawImage(grid, 0, 0)
  // rising candlesticks behind the photo
  ctx.globalAlpha = 0.1; ctx.fillStyle = C.lime; ctx.strokeStyle = C.lime; ctx.lineWidth = 3
  ;[[560, 300, 400, 320, 60], [620, 260, 370, 280, 70], [680, 230, 340, 250, 60], [740, 250, 330, 265, 40], [800, 170, 290, 190, 80], [860, 120, 230, 140, 70], [920, 140, 220, 155, 40], [980, 60, 180, 80, 80], [1040, 20, 130, 40, 70]].forEach(([x, w1, w2, y, h]) => {
    ctx.beginPath(); ctx.moveTo(x, 510 + w1); ctx.lineTo(x, 510 + w2); ctx.stroke(); ctx.fillRect(x - 15, 510 + y, 30, h)
  })
  ctx.globalAlpha = 1

  // top: Cera Funded logo + NEW PARTNER pill
  ctx.drawImage(mark, 64, 59.2, 51.2, 51.2)
  ctx.textBaseline = 'alphabetic'; spaced(ctx, -1.1)
  ctx.font = `700 30.4px ${SANS}`; ctx.fillStyle = '#fff'; ctx.fillText('cera', 128, 94.4)
  ctx.font = `400 30.4px ${SANS}`; ctx.fillStyle = C.mint; ctx.fillText('funded', 198.4, 94.4)
  spaced(ctx, 3); ctx.font = `700 18px ${SANS}`
  const tagW = ctx.measureText('NEW PARTNER').width + 36
  rr(ctx, 1016 - tagW, 63, tagW, 44, 22); ctx.strokeStyle = 'rgba(200,245,66,.45)'; ctx.lineWidth = 1.5; ctx.stroke()
  ctx.fillStyle = C.lime; ctx.textBaseline = 'middle'; ctx.fillText('NEW PARTNER', 1016 - tagW + 18, 85.5)

  // left: Say hello to / NAME
  const words = (name || 'Partner Name').trim().toUpperCase().split(/\s+/)
  const l2 = words.length > 1 ? words.pop() : words.pop()
  const l1 = words.join(' ')
  spaced(ctx, 2); ctx.font = `700 20px ${SANS}`
  const tagSmall = Math.max(ctx.measureText('OFFICIAL').width, ctx.measureText('PARTNER').width)
  let fs = 122
  const fits = () => { ctx.font = `700 ${fs}px ${DISPLAY}`; spaced(ctx, -fs / 30.5); return ctx.measureText(l1).width <= 520 && ctx.measureText(l2).width + 18 + tagSmall <= 540 }
  while (fs > 56 && !fits()) fs -= 2
  const lh = fs * 0.9
  const base2 = 460, base1 = base2 - lh
  const helloY = (l1 ? base1 - fs * 0.86 : base2 - fs * 0.86) - 32
  spaced(ctx, 0); ctx.textBaseline = 'alphabetic'
  ctx.font = `500 40px ${SANS}`; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText('Say hello to', 64, helloY)
  ctx.font = `700 ${fs}px ${DISPLAY}`; spaced(ctx, -fs / 30.5)
  if (l1) { ctx.fillStyle = '#fff'; ctx.fillText(l1, 60, base1) }
  ctx.fillStyle = C.lime; ctx.fillText(l2, 60, base2)
  const l2w = ctx.measureText(l2).width
  spaced(ctx, 2); ctx.font = `700 20px ${SANS}`; ctx.fillStyle = 'rgba(255,255,255,.55)'
  ctx.fillText('OFFICIAL', 60 + l2w + 18, base2 - 43); ctx.fillText('PARTNER', 60 + l2w + 18, base2 - 17)
  // lime rule + copy
  ctx.fillStyle = C.lime; rr(ctx, 64, 494, 120, 6, 3); ctx.fill()
  spaced(ctx, 0)
  const fonts = { normal: `500 26px ${SANS}`, bold: `700 26px ${SANS}` }
  const lines = wrapRuns(ctx, [['The newest name on the ', false], ['Cera Funded', true], [' partner team. Get funded in naira, trade on MT5.', false]], 470, fonts)
  lines.slice(0, 3).forEach((ln, i) => {
    let x = 64
    for (const [w, b] of ln) { ctx.font = b ? fonts.bold : fonts.normal; ctx.fillStyle = b ? '#fff' : 'rgba(255,255,255,.75)'; ctx.fillText(w, x, 553 + i * 36); x += ctx.measureText(w).width }
  })

  // coupon ticket
  ctx.save(); ctx.shadowColor = 'rgba(200,245,66,.25)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20
  ctx.fillStyle = C.lime; rr(ctx, 64, 735, 500, 118, 18); ctx.fill(); ctx.restore()
  ctx.fillStyle = 'rgba(4,17,11,.7)'; spaced(ctx, 3); ctx.font = `700 16px ${SANS}`; ctx.textBaseline = 'alphabetic'; ctx.fillText('USE CODE AT CHECKOUT', 90, 772)
  const cd = (code || 'CODE').trim().toUpperCase()
  let cs = 50; spaced(ctx, 1)
  do { ctx.font = `700 ${cs}px ${DISPLAY}`; cs -= 2 } while (ctx.measureText(cd).width > 300 && cs > 22)
  ctx.fillStyle = C.ink; ctx.fillText(cd, 90, 828)
  ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(4,17,11,.35)'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(415.5, 745); ctx.lineTo(415.5, 843); ctx.stroke(); ctx.restore()
  ctx.fillStyle = '#061a10'; for (const y of [735, 853]) { ctx.beginPath(); ctx.arc(415.5, y, 15, 0, Math.PI * 2); ctx.fill() }
  spaced(ctx, 0); ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = `900 19px ${SANS}`; ctx.textBaseline = 'middle'
  ctx.fillText('at', 489.5, 782); ctx.fillText(site || 'cera.ng', 489.5, 806); ctx.textAlign = 'left'

  // photo card, tilted 4°
  ctx.save(); ctx.translate(815, 460); ctx.rotate((4 * Math.PI) / 180)
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 90; ctx.shadowOffsetY = 40
  ctx.fillStyle = '#fff'; rr(ctx, -195, -260, 390, 520, 26); ctx.fill(); ctx.restore()
  rr(ctx, -189, -254, 378, 508, 20); ctx.save(); ctx.clip()
  ctx.fillStyle = '#16301f'; ctx.fillRect(-189, -254, 378, 508)
  if (photo) {
    const s = Math.max(378 / photo.width, 508 / photo.height) * zoom
    const dw = photo.width * s, dh = photo.height * s
    ctx.drawImage(photo, -189 - (dw - 378) * (posX / 100), -254 - (dh - 508) * (posY / 100), dw, dh)
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `700 24px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Add a photo', 0, 0); ctx.textAlign = 'left'
  }
  ctx.fillStyle = 'rgba(15,184,99,.10)'; ctx.fillRect(-189, -254, 378, 508)
  g = ctx.createLinearGradient(0, -254, 0, 254); g.addColorStop(0.55, 'rgba(7,26,17,0)'); g.addColorStop(1, 'rgba(7,26,17,.65)')
  ctx.fillStyle = g; ctx.fillRect(-189, -254, 378, 508)
  ctx.restore()
  ctx.fillStyle = '#fff'; spaced(ctx, 1); ctx.font = `700 20px ${SANS}`; ctx.textBaseline = 'alphabetic'
  ctx.fillText(`@ ${(name || 'Partner Name').trim()}`, -167, 233)
  ctx.restore()

  // round sticker on the photo corner
  ctx.save(); ctx.translate(605, 235); ctx.rotate((-12 * Math.PI) / 180)
  ctx.fillStyle = C.lime; ctx.beginPath(); ctx.arc(0, 0, 72, 0, Math.PI * 2); ctx.fill()
  ctx.setLineDash([2, 7]); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([])
  ctx.drawImage(darkMark, -24, -24, 48, 48)
  spaced(ctx, 0); ctx.font = `900 15.5px ${SANS}`; ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
  const ring = 'CERA FUNDED • PARTNER • ' + new Date().getFullYear() + ' • '
  let a = -Math.PI / 2 // start on the left, read clockwise over the top
  for (const ch of ring) {
    const w = ctx.measureText(ch).width + 3
    a += w / 2 / 56
    ctx.save(); ctx.rotate(a); ctx.translate(0, -56); ctx.fillText(ch, 0, 0); ctx.restore()
    a += w / 2 / 56
  }
  ctx.textAlign = 'left'; ctx.restore()

  // bottom ribbons
  ctx.save(); ctx.translate(540, 976); ctx.rotate((2 * Math.PI) / 180); ctx.globalAlpha = 0.55; ctx.fillStyle = C.green; ctx.fillRect(-580, -30, 1160, 60); ctx.restore()
  ctx.save(); ctx.translate(540, 985); ctx.rotate((-3 * Math.PI) / 180)
  ctx.fillStyle = C.lime; ctx.fillRect(-580, -37, 1160, 74)
  ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; spaced(ctx, 1)
  const who = (name || 'Partner').trim().toUpperCase()
  let x = -580
  for (let i = 0; x < 600 && i < 20; i++) {
    for (const [t, big] of [['CERA FUNDED', 1], ['✕', 0], [who, 1], ['★', 0]]) {
      ctx.font = big ? `700 34px ${DISPLAY}` : `700 26px ${SANS}`
      x += 22; ctx.fillText(t, x, 2); x += ctx.measureText(t).width + 22
    }
  }
  ctx.restore()
  spaced(ctx, 0); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `700 22px ${SANS}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'
  ctx.fillText(site || 'cera.ng', 1016, 1062); ctx.textAlign = 'left'
  ctx.restore()
}

export default function PartnerCard({ affiliates = [] , initial }) {
  const canvas = useRef(null)
  const [f, setF] = useState({ name: initial?.name || '', code: initial?.code || '', site: 'cera.ng', zoom: 1, posX: 50, posY: 50 })
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (initial) setF((x) => ({ ...x, name: initial.name || x.name, code: initial.code || x.code })) }, [initial])
  useEffect(() => {
    let live = true
    const t = setTimeout(() => { if (live && canvas.current) drawPartnerCard(canvas.current, { ...f, photo }).catch(() => {}) }, 60)
    return () => { live = false; clearTimeout(t) }
  }, [f, photo])
  const pick = async (file) => {
    if (!file || !file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    try { setPhoto(await loadImg(url)); setF((x) => ({ ...x, zoom: 1, posX: 50, posY: 50 })) } catch { alert('Could not read that image') }
  }
  const download = async () => {
    setBusy(true)
    try {
      await drawPartnerCard(canvas.current, { ...f, photo })
      const a = document.createElement('a')
      a.href = canvas.current.toDataURL('image/png')
      a.download = `cera-partner-${(f.name || 'partner').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
      a.click()
    } finally { setBusy(false) }
  }
  const fill = (id) => {
    const r = affiliates.find((x) => String(x.id) === id)
    if (r) setF((x) => ({ ...x, name: r.name, code: (r.codes.find((c) => !c.main) || r.codes[0])?.code || x.code }))
  }
  const slider = (k, label, min, max, step) => (
    <label className="block text-[12.5px] text-ink-3">{label}<input type="range" min={min} max={max} step={step} value={f[k]} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} className="mt-1 w-full accent-brand-500" /></label>
  )
  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <div className="space-y-3">
        {affiliates.length > 0 && (
          <label className="block text-[12.5px] text-ink-3">Fill from an affiliate
            <select defaultValue="" onChange={(e) => fill(e.target.value)} className="input mt-1"><option value="" disabled>Pick one…</option>{affiliates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          </label>
        )}
        <label className="block text-[12.5px] text-ink-3">Partner name<input value={f.name} maxLength={28} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Tunde FX" className="input mt-1" /></label>
        <label className="block text-[12.5px] text-ink-3">Code<input value={f.code} maxLength={20} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="TUNDEFX" className="input mt-1 font-mono" /></label>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-mist/50 px-4 py-5 text-[13.5px] font-semibold hover:border-brand-400">
          <ImagePlus size={17} />{photo ? 'Change photo' : 'Add the partner’s photo'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {photo && <div className="space-y-2 rounded-xl bg-mist p-3">{slider('zoom', 'Zoom', 1, 2.5, 0.01)}{slider('posX', 'Left / right', 0, 100, 1)}{slider('posY', 'Up / down', 0, 100, 1)}<button onClick={() => setF({ ...f, zoom: 1, posX: 50, posY: 50 })} className="btn btn-sm btn-ghost"><RotateCcw size={13} />Reset photo</button></div>}
        <label className="block text-[12.5px] text-ink-3">Website shown<input value={f.site} maxLength={30} onChange={(e) => setF({ ...f, site: e.target.value })} className="input mt-1" /></label>
        <button disabled={busy || !f.name.trim() || !f.code.trim()} onClick={download} className="btn btn-md btn-primary w-full font-bold"><Download size={16} />{busy ? 'Preparing…' : 'Download PNG (1080×1080)'}</button>
        <p className="text-[12px] text-ink-4">Made in your browser; the photo is not uploaded anywhere. Make sure the code exists for this affiliate before posting.</p>
      </div>
      <div className="min-w-0">
        <canvas ref={canvas} width={W} height={W} className="aspect-square w-full max-w-[640px] rounded-2xl shadow-lg ring-1 ring-line" />
      </div>
    </div>
  )
}
