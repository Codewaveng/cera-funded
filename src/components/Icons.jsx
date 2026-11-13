import { useState } from 'react'
import Flag from './Flag'

const HUES = ['#0FB863', '#6366F1', '#F59E0B', '#EC4899', '#0EA5E9', '#8B5CF6', '#14B8A6']
export function Coin({ sym, size = 22, className = '' }) {
  const [missing, setMissing] = useState(false)
  if (missing) {
    const s = sym.toUpperCase()
    const bg = HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length]
    return <span className={`inline-grid shrink-0 place-items-center rounded-full font-black text-white ${className}`} style={{ width: size, height: size, background: bg, fontSize: size * 0.36 }}>{s.slice(0, 3)}</span>
  }
  return <img src={`/brand/coins/${sym}.svg`} width={size} height={size} alt={sym.toUpperCase()} onError={() => setMissing(true)} className={`inline-block shrink-0 ${className}`} loading="lazy" />
}

export function Pair({ flags, size = 22 }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size * 1.55, height: size }}>
      <Flag cc={flags[0]} size={size} className="absolute left-0 top-0 ring-2 ring-white" />
      <Flag cc={flags[1]} size={size} className="absolute right-0 top-0 ring-2 ring-white" />
    </span>
  )
}

export function Metal({ label, size = 22 }) {
  const gold = label === 'Gold', silver = label === 'Silver'
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-[9px] font-bold text-white" style={{ width: size, height: size, background: gold ? 'linear-gradient(135deg,#F6D365,#C99A1E)' : silver ? 'linear-gradient(135deg,#E5E7EB,#9CA3AF)' : 'linear-gradient(135deg,#1F2A24,#4A5650)' }}>
      {gold ? 'Au' : silver ? 'Ag' : 'IDX'}
    </span>
  )
}

export function Logo3P({ name, size = 20, className = '', mono = false }) {
  return <img src={`/brand/logos/${name}.svg`} width={size} height={size} alt={name} className={`inline-block shrink-0 ${mono ? 'brightness-0 invert' : ''} ${className}`} loading="lazy" />
}

export function MT5({ className = 'h-7', white = false }) {
  return <img src={white ? '/brand/partners/metatrader5-white.png' : '/brand/partners/metatrader5.svg'} alt="MetaTrader 5" className={`w-auto ${className}`} loading="lazy" />
}
export function MT5Sign({ size = 36, white = false }) {
  return <img src={white ? '/brand/partners/metatrader5-sign-white.png' : '/brand/partners/metatrader5-sign.svg'} alt="MetaTrader 5" width={size} height={size} className="shrink-0 object-contain" loading="lazy" />
}
export function CTrader({ className = 'h-7', dark = false }) {
  return <img src={dark ? '/brand/partners/ctrader-logo-light.svg' : '/brand/partners/ctrader-logo-dark.svg'} alt="cTrader" className={`w-auto ${className}`} loading="lazy" />
}
export function CTraderSign({ size = 36, white = false }) {
  return <img src={white ? '/brand/partners/ctrader-icon-white.svg' : '/brand/partners/ctrader-icon.svg'} alt="cTrader" width={size} height={size} className="shrink-0" loading="lazy" />
}

// Payment method badges (Visa/Mastercard from simple-icons; Verve and bank transfer drawn as text badges).
export function PayBadges({ dark = false }) {
  const box = `flex h-9 items-center gap-2 rounded-lg px-3 text-[12.5px] font-semibold ${dark ? 'bg-white/[.06] text-white/80 ring-1 ring-white/10' : 'bg-white text-ink-2 ring-1 ring-line'}`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={box}><Logo3P name="visa" size={34} className={dark ? 'brightness-0 invert' : ''} /></span>
      <span className={box}><Logo3P name="mastercard" size={22} /></span>
      <span className={box}><span className="italic tracking-tight" style={{ color: dark ? '#fff' : '#00425F' }}>Verve</span></span>
      <span className={box}>₦ Bank transfer</span>
      <span className={box}><Coin sym="usdt" size={18} />USDT</span>
      <span className={box}><Coin sym="btc" size={18} />BTC</span>
    </div>
  )
}
