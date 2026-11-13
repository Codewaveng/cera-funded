// Circle flag from public/brand/flags (circle-flags, MIT). Falls back to a code badge.
const HAVE = new Set(['ng', 'gh', 'ke', 'za', 'in', 'br', 'sg', 'us', 'eu', 'gb', 'jp', 'au', 'ca', 'ch', 'nz', 'cm', 'ug', 'eg', 'cn', 'hk', 'mx', 'se', 'no'])

export default function Flag({ cc, size = 18, className = '' }) {
  const c = cc.toLowerCase()
  if (!HAVE.has(c)) {
    return <span className={`inline-flex h-[18px] min-w-[26px] items-center justify-center rounded-[5px] bg-ink/[.06] px-1 text-[10px] font-semibold text-ink-3 ${className}`}>{cc.toUpperCase()}</span>
  }
  return <img src={`/brand/flags/${c}.svg`} width={size} height={size} alt={cc.toUpperCase()} className={`inline-block shrink-0 rounded-full ring-1 ring-black/5 ${className}`} loading="lazy" />
}
