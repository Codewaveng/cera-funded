import { Link } from 'react-router-dom'
import Logo from './Logo'
import { MT5, CTrader, PayBadges } from './Icons'

const COLS = [
  ['Trade', [['Challenges', '/challenges'], ['Trading rules', '/rules'], ['Payouts', '/payouts'], ['Leaderboard', '/leaderboard']]],
  ['Company', [['About', '/about'], ['Affiliate', '/affiliate'], ['Brand & media kit', '/media-kit'], ['FAQ', '/faq'], ['Contact & support', '/contact']]],
  ['Legal', [['Terms', '/legal/terms'], ['Privacy', '/legal/privacy'], ['Risk disclosure', '/legal/risk'], ['Refund policy', '/legal/refund'], ['AML / KYC', '/legal/aml-kyc'], ['Restricted countries', '/legal/restricted-countries']]],
]

const Social = ({ label, d }) => (
  <a href="#" aria-label={label} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-white/70 transition hover:border-brand-400 hover:text-brand-300">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d={d} /></svg>
  </a>
)

export default function Footer() {
  return (
    <footer className="bg-ink text-white">
      <div className="wrap grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div>
          <Logo dark />
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/60">
            A sharper prop firm for forex and crypto traders. Clear rules, fast payouts, and a dashboard that shows you exactly where you stand.
          </p>
          <div className="mt-6 flex gap-2">
            <Social label="X" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
            <Social label="Telegram" d="M21.5 3.6 2.9 10.8c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.4-1.5ZM9 13.6l9-5.7c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.2L9 13.6Z" />
            <Social label="Discord" d="M19.6 5.4A17 17 0 0 0 15.4 4l-.5 1a15.7 15.7 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.4C1.7 9.4 1 13.3 1.3 17.2a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 11.4 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.5-.7-8.4-3.1-11.8ZM8.5 14.8c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" />
            <Social label="Instagram" d="M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2Zm6.1-8.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM21.9 8c-.1-1.6-.4-3-1.6-4.2S17.6 2.1 16 2c-1.6-.1-6.4-.1-8 0-1.6.1-3 .4-4.2 1.6S2.1 6.4 2 8c-.1 1.6-.1 6.4 0 8 .1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.6.1-6.4 0-8Z" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([h, links]) => (
            <div key={h}>
              <h4 className="text-[13px] font-medium uppercase tracking-[0.08em] text-white/40">{h}</h4>
              <ul className="mt-4 space-y-2.5">
                {links.map(([l, to]) => (
                  <li key={to}><Link to={to} className="text-[15px] text-white/75 transition hover:text-white">{l}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-5 py-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-5">
            <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-white/40">Platforms</span>
            <MT5 white className="h-6" />
            <CTrader dark className="h-6" />
          </div>
          <PayBadges dark />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap space-y-4 py-8 text-[12.5px] leading-relaxed text-white/45">
          <p>
            All accounts provided by Cera Funded are simulated. Cera Funded does not provide brokerage services, accept deposits, or offer investment advice. Rewards are paid from company funds based on simulated performance. Trading leveraged products carries a high level of risk. Past performance, real or simulated, does not guarantee future results. Residents of restricted jurisdictions may not use our services.
          </p>
          <div className="flex flex-col justify-between gap-2 sm:flex-row">
            <span>© {new Date().getFullYear()} Cera Funded. All rights reserved.</span>
            <span>support@cerafunded.com</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
