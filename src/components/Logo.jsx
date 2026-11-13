import { useId } from 'react'

export function Mark({ size = 32, className = '' }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2FD07D" />
          <stop offset="1" stopColor="#077842" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="32" y1="0" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#g${id})`} />
      <rect width="64" height="34" rx="16" fill={`url(#s${id})`} />
      <path d="M42.6 21.4 A15 15 0 1 0 42.6 42.6" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <circle cx="46.5" cy="32" r="4.2" fill="#C8F542" />
    </svg>
  )
}

export default function Logo({ size = 30, dark = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark size={size} />
      <span className={`text-[19px] leading-none tracking-[-0.04em] ${dark ? 'text-white' : 'text-ink'}`}>
        <span className="font-bold">cera</span>{' '}
        <span className={`font-normal ${dark ? 'text-brand-300' : 'text-brand-600'}`}>funded</span>
      </span>
    </span>
  )
}
