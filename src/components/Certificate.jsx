// Vector certificate: structured, verifiable (QR to /verify/:code) and exportable to a 2400px PNG.
import { useEffect, useId, useRef, useState } from 'react'
import QRCode from 'qrcode'

const W = 1600, H = 1100
const TITLES = { payout: 'Payout Certificate', funded: 'Certificate of Achievement', phase: 'Certificate of Achievement' }
// which step was passed: stored on new certificates; older ones fall back by kind
const stepOf = (c) => c.meta?.step || (c.kind === 'phase' ? 'phase1' : c.kind === 'funded' ? 'funded' : null)
const BADGE = { phase1: 'PHASE 1 PASSED · 2 STEP', phase2: 'PHASE 2 PASSED · FUNDED', 'one-step': '1 STEP PASSED · FUNDED', funded: 'FUNDED TRADER' }
const LINES = {
  payout: () => `has been paid a profit share of`,
  phase1: () => `has successfully passed Phase 1 of the Cera Funded 2 Step evaluation on an account of`,
  phase2: () => `has passed Phase 2 of the 2 Step evaluation and is now a Cera Funded trader on an account of`,
  'one-step': () => `has passed the 1 Step evaluation and is now a Cera Funded trader on an account of`,
  funded: () => `has passed the Cera Funded evaluation and now trades a funded account of`,
}
const PLAN_NAME = { 'two-step': '2 Step', 'one-step': '1 Step', instant: 'Instant' }
const fmt = (n) => `₦${Math.round(n || 0).toLocaleString('en-NG')}`

export function certUrl(code) { return `${window.location.origin}/verify/${code}` }

export default function Certificate({ cert, name, svgRef }) {
  const uid = useId().replace(/:/g, '')
  const [qr, setQr] = useState('')
  useEffect(() => {
    QRCode.toDataURL(certUrl(cert.code), { margin: 0, width: 360, color: { dark: '#032B19', light: '#00000000' }, errorCorrectionLevel: 'M' }).then(setQr)
  }, [cert.code])
  const kind = cert.kind || 'payout'
  const date = new Date(cert.createdAt || cert.issuedAt || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const meta = cert.meta || {}
  const step = kind === 'payout' ? null : stepOf(cert)
  const badge = step ? BADGE[step] : null
  const rows = [
    ['Certificate ID', cert.code],
    ['Issued', date],
    [kind === 'payout' ? 'Paid out' : 'Account size', fmt(cert.amount)],
    kind !== 'payout' && meta.model ? ['Programme', `${PLAN_NAME[meta.model] || 'Challenge'} · ${meta.market === 'crypto' ? 'Crypto' : 'MT5'}`] : ['Market', meta.market === 'crypto' ? 'Crypto' : meta.market === 'forex' ? 'Forex · MT5' : 'Cera Funded'],
  ]
  // guilloche rings
  const rings = Array.from({ length: 18 }, (_, i) => i)
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="block h-auto w-full" style={{ fontFamily: 'Satoshi, Segoe UI, Arial, sans-serif' }}>
      <defs>
        <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#04170E" /><stop offset="0.55" stopColor="#063A23" /><stop offset="1" stopColor="#0A5A36" /></linearGradient>
        <linearGradient id={`gold${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E9F99A" /><stop offset="0.5" stopColor="#C8F542" /><stop offset="1" stopColor="#7FBF2A" /></linearGradient>
        <radialGradient id={`glow${uid}`} cx="0.85" cy="0.1" r="0.7"><stop offset="0" stopColor="#2FD07D" stopOpacity=".35" /><stop offset="1" stopColor="#2FD07D" stopOpacity="0" /></radialGradient>
        <pattern id={`dots${uid}`} width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#fff" fillOpacity=".05" /></pattern>
      </defs>
      <rect width={W} height={H} rx="36" fill={`url(#bg${uid})`} />
      <rect width={W} height={H} rx="36" fill={`url(#dots${uid})`} />
      <rect width={W} height={H} rx="36" fill={`url(#glow${uid})`} />
      {/* frame */}
      <rect x="34" y="34" width={W - 68} height={H - 68} rx="24" fill="none" stroke={`url(#gold${uid})`} strokeWidth="2" opacity=".75" />
      <rect x="50" y="50" width={W - 100} height={H - 100} rx="18" fill="none" stroke="#fff" strokeOpacity=".12" strokeWidth="1" strokeDasharray="2 7" />
      {/* guilloche */}
      <g transform="translate(1310 300)" opacity=".22">
        {rings.map((i) => <ellipse key={i} rx={170 - i * 3} ry={70 + i * 4} transform={`rotate(${i * 10})`} fill="none" stroke="#C8F542" strokeWidth="0.8" />)}
      </g>
      {/* header */}
      <g transform="translate(110 108)">
        <rect width="64" height="64" rx="16" fill="#0FB863" />
        <path d="M42.6 21.4 A15 15 0 1 0 42.6 42.6" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
        <circle cx="46.5" cy="32" r="4.2" fill="#C8F542" />
        <text x="84" y="42" fontSize="34" fontWeight="700" fill="#fff" letterSpacing="-1">cera <tspan fontWeight="400" fill="#6BE3A2">funded</tspan></text>
      </g>
      <text x={W - 110} y="150" textAnchor="end" fontSize="18" fill="#fff" fillOpacity=".55" letterSpacing="4">VERIFIED · {cert.code}</text>

      {/* title */}
      <text x="110" y={badge ? 286 : 300} fontSize={badge ? 30 : 24} fontWeight="700" fill={`url(#gold${uid})`} letterSpacing={badge ? 8 : 9}>{TITLES[kind].toUpperCase()}</text>
      {badge && (
        <g transform="translate(110 310)">
          <rect width={badge.length * 13.6 + 48} height="44" rx="22" fill="#C8F542" />
          <text x="24" y="29" fontSize="18" fontWeight="800" fill="#04170E" letterSpacing="3">{badge}</text>
        </g>
      )}
      <text x="110" y={badge ? 402 : 350} fontSize="22" fill="#fff" fillOpacity=".6">This certifies that</text>
      <text x="106" y={badge ? 482 : 452} fontSize="92" fontWeight="900" fill="#fff" letterSpacing="-3">{name}</text>
      <text x="110" y={badge ? 534 : 512} fontSize="24" fill="#fff" fillOpacity=".7">{(LINES[step || kind] || LINES[kind])(cert)}</text>
      <text x="104" y={badge ? 654 : 640} fontSize="128" fontWeight="900" fill={`url(#gold${uid})`} letterSpacing="-5">{fmt(cert.amount)}</text>

      {/* detail grid */}
      <g transform="translate(110 760)">
        <rect width="1020" height="130" rx="18" fill="#fff" fillOpacity=".05" stroke="#fff" strokeOpacity=".1" />
        {rows.map(([k, v], i) => (
          <g key={k} transform={`translate(${32 + i * 252} 48)`}>
            <text fontSize="15" fill="#fff" fillOpacity=".45" letterSpacing="2">{k.toUpperCase()}</text>
            <text y="42" fontSize="25" fontWeight="700" fill="#fff">{v}</text>
          </g>
        ))}
      </g>

      {/* signature + seal */}
      <g transform="translate(110 980)">
        <path d="M0 0 C 30 -30, 60 10, 90 -12 S 150 -26, 190 -6" fill="none" stroke="#C8F542" strokeWidth="3" strokeLinecap="round" />
        <line x1="0" y1="14" x2="300" y2="14" stroke="#fff" strokeOpacity=".25" />
        <text y="44" fontSize="16" fill="#fff" fillOpacity=".55">Head of Risk, Cera Funded</text>
      </g>
      <g transform="translate(1310 820)">
        <circle r="118" fill="#032B19" stroke={`url(#gold${uid})`} strokeWidth="3" />
        <circle r="102" fill="none" stroke="#C8F542" strokeOpacity=".4" strokeDasharray="3 6" />
      </g>
      <g transform="translate(1310 815)">
        <rect x="-74" y="-74" width="148" height="148" rx="12" fill="#F4FFE0" opacity={qr ? 1 : 0} />
        {qr && <image href={qr} x="-66" y="-66" width="132" height="132" />}
      </g>
      <text x="1310" y="970" textAnchor="middle" fontSize="15" fill="#fff" fillOpacity=".6" letterSpacing="2">SCAN TO VERIFY</text>
      <text x={W - 110} y={H - 76} textAnchor="end" fontSize="14" fill="#fff" fillOpacity=".35">Simulated trading account. Verify at {window.location.host}/verify/{cert.code}</text>
    </svg>
  )
}

/** Render an SVG element to a PNG and download it. */
export async function downloadSvgPng(svg, filename, scale = 1.5) {
  const xml = new XMLSerializer().serializeToString(svg)
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
  await img.decode()
  const c = document.createElement('canvas')
  c.width = W * scale; c.height = H * scale
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = filename
  a.click()
}

export function useCertRef() { return useRef(null) }
