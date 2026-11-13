import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, X, Copy, Check } from 'lucide-react'
import { PageHero, SectionHead } from '../components/ui'
import { Reveal, Stagger, item } from '../components/motion'
import { Mark } from '../components/Logo'
import { Coin, MT5, CTrader } from '../components/Icons'

const DESIGNS = [
  ['ig-launch', 'Launch post', 'Instagram / X · 1080×1080', 'aspect-square'],
  ['ig-markets', 'Forex + crypto post', 'Instagram / X · 1080×1080', 'aspect-square'],
  ['ig-plans', 'Price list post', 'Instagram · 1080×1350', 'aspect-[4/5]'],
  ['ig-payout', 'Payout certificate (template)', 'Instagram · 1080×1350', 'aspect-[4/5]'],
  ['ig-story-promo', 'Promo story', 'Stories / Status · 1080×1920', 'aspect-[9/16]'],
  ['avatar', 'Profile picture', 'All socials · 800×800', 'aspect-square'],
]
const WIDE = [
  ['web-promo', 'Website promo banner', '2400×600'],
  ['x-banner', 'X / LinkedIn header', '1500×500'],
  ['../og-image', 'Link preview (OG image)', '1200×630'],
]
const COLORS = [['Cera Green', '#0FB863', 'bg-brand-500 text-white'], ['Deep Green', '#032B19', 'bg-brand-950 text-white'], ['Lime', '#C8F542', 'bg-lime text-ink'], ['Ink', '#0A1510', 'bg-ink text-white'], ['Mist', '#F6F8F7', 'bg-mist text-ink ring-1 ring-line'], ['White', '#FFFFFF', 'bg-white text-ink ring-1 ring-line']]
const LOGOS = [['mark.svg', 'App mark'], ['logo.svg', 'Logo · light'], ['logo-on-dark.svg', 'Logo · dark'], ['logo.png', 'Logo · PNG'], ['icon-512.png', 'App icon 512'], ['favicon.svg', 'Favicon']]

function Swatch({ name, hex, cls }) {
  const [ok, setOk] = useState(false)
  return (
    <button onClick={() => { navigator.clipboard?.writeText(hex); setOk(true); setTimeout(() => setOk(false), 1200) }} className={`group flex h-32 flex-col justify-between rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${cls}`}>
      <span className="text-[14px] font-semibold">{name}</span>
      <span className="flex items-center justify-between font-mono text-[13px] opacity-80">{hex}{ok ? <Check size={14} /> : <Copy size={14} className="opacity-0 transition group-hover:opacity-100" />}</span>
    </button>
  )
}

export default function MediaKit() {
  const [open, setOpen] = useState(null)
  const src = (n) => `/brand/marketing/${n}.png`
  return (
    <>
      <PageHero eyebrow="Brand & media kit" title="Everything you need to talk about Cera." sub="Logos, colours and ready to post designs for affiliates, partners and press. Click any design to preview, download in one tap.">
        <div className="flex flex-wrap items-center gap-4">
          <Mark size={44} />
          <span className="h-8 w-px bg-line" />
          <MT5 className="h-7" /><CTrader className="h-7" />
          <span className="h-8 w-px bg-line" />
          <span className="flex -space-x-2">{['btc', 'eth', 'sol', 'xrp', 'usdt'].map((c) => <Coin key={c} sym={c} size={32} className="rounded-full ring-2 ring-white" />)}</span>
        </div>
      </PageHero>

      <section className="wrap py-16 sm:py-20">
        <SectionHead eyebrow="Social posts" title="Ready to post designs." sub="Built at native sizes for Instagram, X, WhatsApp Status and Telegram." />
        <Stagger className="mt-10 columns-1 gap-5 sm:columns-2 lg:columns-3 [&>*]:mb-5">
          {DESIGNS.map(([n, t, d, ar]) => (
            <motion.figure key={n} variants={item} className="card group break-inside-avoid overflow-hidden p-2">
              <button onClick={() => setOpen([n, t])} className={`block w-full overflow-hidden rounded-xl bg-mist ${ar}`}>
                <img src={src(n)} alt={t} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
              </button>
              <figcaption className="flex items-center justify-between px-2 pb-1 pt-3">
                <div><div className="text-[14.5px] font-semibold">{t}</div><div className="text-[12.5px] text-ink-4">{d}</div></div>
                <a href={src(n)} download className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist" aria-label={`Download ${t}`}><Download size={16} /></a>
              </figcaption>
            </motion.figure>
          ))}
        </Stagger>
      </section>

      <section className="bg-mist/60 py-16 sm:py-20">
        <div className="wrap">
          <SectionHead eyebrow="Banners" title="Headers and link previews." />
          <Stagger className="mt-10 grid gap-5">
            {WIDE.map(([n, t, d]) => (
              <motion.figure key={n} variants={item} className="card group overflow-hidden p-2">
                <button onClick={() => setOpen([n, t])} className="block w-full overflow-hidden rounded-xl"><img src={src(n)} alt={t} loading="lazy" className="w-full transition duration-500 group-hover:scale-[1.01]" /></button>
                <figcaption className="flex items-center justify-between px-2 pb-1 pt-3">
                  <div><div className="text-[14.5px] font-semibold">{t}</div><div className="text-[12.5px] text-ink-4">{d}</div></div>
                  <a href={src(n)} download className="btn btn-sm btn-ghost"><Download size={15} />PNG</a>
                </figcaption>
              </motion.figure>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="wrap grid gap-12 py-16 sm:py-20 lg:grid-cols-2">
        <div>
          <SectionHead eyebrow="Colours" title="The palette." sub="Click a swatch to copy its hex." />
          <Reveal delay={0.1} className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">{COLORS.map(([n, h, c]) => <Swatch key={n} name={n} hex={h} cls={c} />)}</Reveal>
        </div>
        <div>
          <SectionHead eyebrow="Logos" title="Logo files." sub="Keep clear space equal to the dot in the mark. Don’t recolour or stretch." />
          <Reveal delay={0.1} className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {LOGOS.map(([f, l]) => (
              <a key={f} href={`/brand/${f}`} download className={`card group flex h-32 flex-col items-center justify-center gap-3 p-4 transition hover:shadow-lift ${f.includes('dark') ? 'bg-ink' : ''}`}>
                <img src={`/brand/${f}`} alt={l} className="max-h-12 max-w-full" />
                <span className={`flex items-center gap-1 text-[12.5px] ${f.includes('dark') ? 'text-white/70' : 'text-ink-3'}`}><Download size={13} />{l}</span>
              </a>
            ))}
          </Reveal>
          <p className="mt-4 text-[12.5px] leading-relaxed text-ink-4">MetaTrader 5 and cTrader logos are trademarks of MetaQuotes Ltd and Spotware/cTrader Ltd, used to show supported platforms. Coin icons: cryptocurrency-icons (CC0). Flags: circle-flags (MIT).</p>
        </div>
      </section>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] grid place-items-center bg-ink/80 p-4 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div initial={{ scale: 0.94 }} animate={{ scale: 1 }} exit={{ scale: 0.96 }} className="relative flex max-h-full max-w-5xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
              <img src={src(open[0])} alt={open[1]} className="max-h-[80vh] w-auto rounded-xl shadow-2xl" />
              <div className="mt-4 flex gap-2">
                <a href={src(open[0])} download className="btn btn-md btn-lime"><Download size={16} />Download</a>
                <button onClick={() => setOpen(null)} className="btn btn-md border border-white/20 text-white"><X size={16} />Close</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
