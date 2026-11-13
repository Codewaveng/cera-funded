import { Link } from 'react-router-dom'
import { Reveal } from './motion'

export function Btn({ to, href, variant = 'primary', size = 'md', className = '', children, ...rest }) {
  const cls = `btn btn-${size} btn-${variant} ${className}`
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>
  if (href) return <a href={href} className={cls} {...rest}>{children}</a>
  return <button className={cls} {...rest}>{children}</button>
}

export function SectionHead({ eyebrow, title, sub, center = false, className = '' }) {
  return (
    <div className={`${center ? 'mx-auto text-center' : ''} max-w-2xl ${className}`}>
      {eyebrow && (
        <Reveal>
          <span className="eyebrow">{eyebrow}</span>
        </Reveal>
      )}
      <Reveal delay={0.05}><h2 className="h-section mt-4">{title}</h2></Reveal>
      {sub && <Reveal delay={0.1}><p className="lead mt-4">{sub}</p></Reveal>}
    </div>
  )
}

// Simple page header for inner pages, only the landing page gets a full hero.
export function PageHero({ eyebrow, title, sub, children }) {
  return (
    <header className="border-b border-line">
      <div className="wrap flex flex-col gap-6 pb-10 pt-28 sm:pt-36 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div className="max-w-2xl">
          {eyebrow && <Reveal><span className="eyebrow">{eyebrow}</span></Reveal>}
          <Reveal delay={0.05}><h1 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[42px]">{title}</h1></Reveal>
          {sub && <Reveal delay={0.1}><p className="mt-3 text-[16px] leading-relaxed text-ink-3">{sub}</p></Reveal>}
        </div>
        {children && <Reveal delay={0.15} className="shrink-0">{children}</Reveal>}
      </div>
    </header>
  )
}

export function Pill({ tone = 'green', children, className = '' }) {
  const tones = {
    green: 'bg-brand-50 text-brand-700 ring-1 ring-brand-500/15',
    gray: 'bg-mist text-ink-3 ring-1 ring-line',
    red: 'bg-red-50 text-red-600 ring-1 ring-red-500/15',
    amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-500/20',
    lime: 'bg-lime-soft text-ink ring-1 ring-lime/60',
    dark: 'bg-ink text-white',
  }
  return <span className={`chip ${tones[tone]} ${className}`}>{children}</span>
}

export function BrandIcon({ name, size = 48, className = '' }) {
  return <img src={`/brand/icons/${name}.svg`} width={size} height={size} alt="" className={className} loading="lazy" />
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-4">{hint}</span>}
    </label>
  )
}
