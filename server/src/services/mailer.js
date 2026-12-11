// Email through Brevo's HTTPS API (not SMTP: Render's free plan blocks outgoing SMTP ports).
//   POST https://api.brevo.com/v3/smtp/email   header api-key: <Brevo API key>
// Key, sender and daily limit are set in Admin > Email (services/settings.js).
//
// Daily limit (Brevo free = 300/day). Every email has a priority:
//   0 critical  verification, password reset           always sent while under the limit, queued past it
//   1 high      payment, MT5 login, step passed, payout  sent until the limit, then queued for the next day
//   2 normal    KYC decision, password changed           stops at 95% of the limit (queued)
//   3 low       anything optional                       stops at 85% of the limit (skipped)
// The count is kept per UTC day in the database, so the website and the PC worker share it. Queued emails go out
// automatically when the new day starts. A failed email never blocks the action that triggered it.
import { User, EmailOut, EmailDay } from '../models/index.js'
import { config, isRenderUrl } from '../config.js'
import { brevoCreds } from './settings.js'

const API = 'https://api.brevo.com/v3/smtp/email'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// links in emails use the site address from Admin > Email (default https://cera.ng), the same on every server
// an address saved as the Render URL (cera-funded.onrender.com) is ignored, so emails always link to cera.ng
export const siteUrl = (path = '/') => { const saved = brevoCreds().siteUrl; return `${String((!isRenderUrl(saved) && saved) || config.clientOrigin || '').replace(/\/$/, '')}${path}` }
const mask = (e) => String(e || '').replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => `${a}${'*'.repeat(Math.min(b.length, 5))}${c}`)
export const PRIORITY = { critical: 0, high: 1, normal: 2, low: 3 }
const day = () => new Date().toISOString().slice(0, 10)

/* ---------------------------------------------------------------- template */
// Table layout and inline styles only, so Gmail, Outlook and phone mail apps all show it the same way.
const C = { ink: '#0A1510', deep: '#04170E', green: '#0FB863', mint: '#6BE3A2', lime: '#C8F542', text: '#334039', soft: '#7A857F', line: '#E3EAE6', bg: '#EEF2EF' }

export function template({ title, intro, body, badge, details, cta, link, note, preheader, tone = 'green' }) {
  const p = (t, extra = '') => `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:${C.text};${extra}">${esc(t).replace(/\n/g, '<br>')}</p>`
  const paras = String(body || '').split(/\n{2,}/).filter(Boolean).map((t) => p(t)).join('')
  const accent = tone === 'red' ? '#E5484D' : tone === 'amber' ? '#F5A524' : C.lime
  const badgeHtml = badge ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr><td style="background:${tone === 'red' ? '#FDECEC' : tone === 'amber' ? '#FFF6E5' : '#EEFCC4'};border-radius:999px;padding:6px 14px;font-size:11.5px;font-weight:800;letter-spacing:1.6px;color:${tone === 'red' ? '#B42318' : tone === 'amber' ? '#8A5300' : '#285A00'};text-transform:uppercase">${esc(badge)}</td></tr></table>` : ''
  const rows = (details || []).filter(([, v]) => v !== undefined && v !== null && v !== '')
  const detailsHtml = rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border:1px solid ${C.line};border-radius:14px;border-collapse:separate;overflow:hidden">${rows.map(([k, v], i) => `<tr><td style="padding:12px 16px;font-size:13px;color:${C.soft};${i ? `border-top:1px solid ${C.line};` : ''}width:42%">${esc(k)}</td><td style="padding:12px 16px;font-size:14px;font-weight:700;color:${C.ink};text-align:right;${i ? `border-top:1px solid ${C.line};` : ''}">${esc(v)}</td></tr>`).join('')}</table>` : ''
  const button = cta && link ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 6px"><tr><td style="border-radius:999px;background:${C.lime}"><a href="${esc(link)}" style="display:inline-block;padding:15px 30px;font-size:15px;font-weight:800;color:${C.ink};text-decoration:none;border-radius:999px">${esc(cta)} &rarr;</a></td></tr></table>` : ''
  const host = siteUrl('/').replace(/^https?:\/\//, '').replace(/\/$/, '')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader || intro || body || '').slice(0, 140)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px">
  <tr><td style="background:${C.deep};border-radius:20px 20px 0 0;padding:24px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td><img src="${esc(siteUrl('/brand/icon-192.png'))}" width="34" height="34" alt="" style="display:inline-block;vertical-align:middle;border-radius:9px;border:0"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-size:20px;font-weight:800;color:#fff;letter-spacing:-0.4px">cera</span><span style="display:inline-block;vertical-align:middle;margin-left:5px;font-size:20px;color:${C.mint};letter-spacing:-0.4px">funded</span></td>
      <td align="right" style="font-size:11px;letter-spacing:1.6px;color:rgba(255,255,255,.5);text-transform:uppercase">Forex · MT5 · ₦</td>
    </tr></table>
  </td></tr>
  <tr><td style="height:4px;background:${accent};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="background:#fff;padding:34px 30px 28px;border-radius:0 0 20px 20px">
    ${badgeHtml}
    <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;font-weight:800;color:${C.ink};letter-spacing:-0.5px">${esc(title)}</h1>
    ${intro ? p(intro, `font-size:16px;color:${C.ink}`) : ''}
    ${paras}
    ${detailsHtml}
    ${button}
    ${note ? `<p style="margin:20px 0 0;padding:14px 16px;background:#F5F8F6;border-radius:12px;font-size:13px;line-height:1.55;color:${C.soft}">${esc(note)}</p>` : ''}
    ${link ? `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:${C.soft}">Button not working? Open this link:<br><a href="${esc(link)}" style="color:#079650;word-break:break-all">${esc(link)}</a></p>` : ''}
  </td></tr>
  <tr><td style="padding:20px 10px 6px;text-align:center;font-size:12px;line-height:1.7;color:${C.soft}">
    Cera Funded · naira forex prop firm on MetaTrader 5<br>
    <a href="${esc(siteUrl('/dashboard'))}" style="color:#079650;text-decoration:none">Dashboard</a> &nbsp;·&nbsp; <a href="${esc(siteUrl('/dashboard/support'))}" style="color:#079650;text-decoration:none">Support</a> &nbsp;·&nbsp; <a href="${esc(siteUrl('/dashboard/settings'))}" style="color:#079650;text-decoration:none">Email settings</a><br>
    <span style="color:#A3ACA7">All accounts are simulated. You get this email because you have an account at ${esc(host)}.</span>
  </td></tr>
</table></td></tr></table></body></html>`
}

const textVersion = ({ title, intro, body, details, cta, link, note }) =>
  [title, intro, body, (details || []).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}: ${v}`).join('\n'), link ? `${cta || 'Open'}: ${link}` : '', note, `Cera Funded · ${siteUrl('/')}`].filter(Boolean).join('\n\n')

/* ---------------------------------------------------------------- sending */
export const mailLive = () => { const c = brevoCreds(); return Boolean(c.apiKey && c.senderEmail) }
export const dailyLimit = () => Math.max(10, Number(brevoCreds().dailyLimit) || 300)

/** One raw send through Brevo. No accounting; use queueMail for anything users receive. */
export async function deliver({ to, name, subject, html, text }) {
  const c = brevoCreds()
  if (!c.apiKey || !c.senderEmail) return { ok: false, error: 'Email is not set up (Admin > Email)' }
  const payload = { sender: { email: c.senderEmail, name: c.senderName || 'Cera Funded' }, to: [{ email: to, ...(name ? { name } : {}) }], subject, htmlContent: html, textContent: text, ...(c.replyTo ? { replyTo: { email: c.replyTo } } : {}) }
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'api-key': c.apiKey, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) })
    const data = await r.json().catch(() => ({}))
    if (r.ok) return { ok: true, id: data.messageId }
    const why = data?.message || data?.code || ''
    const quota = r.status === 429 || /quota|limit/i.test(why)
    const error = r.status === 401
      ? (c.apiKey.startsWith('xsmtpsib-') ? 'That is a Brevo SMTP key. Paste an API key instead (Brevo > SMTP & API > API keys, starts with xkeysib-).'
        : /ip/i.test(why) ? `Brevo blocked this server's IP address: ${why}. In Brevo > Security > Authorized IPs, turn off IP blocking for API keys.`
        : `Brevo refused the API key${why ? `: ${why}` : ''}. Make sure you pasted the API key (starts with xkeysib-), not the SMTP key.`)
      : `Brevo answered ${r.status}${why ? `: ${why}` : ''}`
    console.warn(`[mail] to ${mask(to)} failed: ${error}`)
    return { ok: false, error, quota }
  } catch (e) {
    console.warn('[mail] send failed', e.message)
    return { ok: false, error: `Could not reach Brevo: ${e.message}`, retry: true }
  }
}

// Take one slot from today's budget for this priority. Returns true when the email may go out now.
async function takeSlot(priority) {
  const limit = dailyLimit()
  const cap = priority >= 3 ? Math.floor(limit * 0.85) : priority === 2 ? Math.floor(limit * 0.95) : limit
  const id = day()
  await EmailDay.updateOne({ _id: id }, { $setOnInsert: { sent: 0 } }, { upsert: true }).catch(() => {})
  const r = await EmailDay.updateOne({ _id: id, sent: { $lt: cap } }, { $inc: { sent: 1 } })
  return r.modifiedCount === 1
}
const giveBack = () => EmailDay.updateOne({ _id: day(), sent: { $gt: 0 } }, { $inc: { sent: -1 } }).catch(() => {})

/**
 * Send an email users receive, within the daily limit.
 * msg: { kind, priority, user, to, name, subject, title, intro, body, badge, details, cta, link, note, tone, dedupeMinutes }
 * Returns { status: 'sent' | 'queued' | 'skipped' | 'failed', reason? }.
 */
export async function queueMail(msg) {
  const priority = msg.priority ?? PRIORITY.normal
  const kind = msg.kind || 'other'
  const base = { kind, priority, user: msg.user, to: msg.to, subject: msg.subject }
  if (!mailLive()) return { status: 'skipped', reason: 'email not set up' }
  if (!msg.to) return { status: 'skipped', reason: 'no recipient' }
  // the same kind of email to the same person within a few minutes is a duplicate (a retry or a repeated sync)
  const dedupe = msg.dedupeMinutes ?? 3
  if (dedupe && await EmailOut.exists({ to: msg.to, kind, subject: msg.subject, status: { $in: ['sent', 'queued'] }, createdAt: { $gte: new Date(Date.now() - dedupe * 60e3) } })) {
    return { status: 'skipped', reason: 'duplicate' }
  }
  const html = template(msg)
  const text = textVersion(msg)
  const payload = { to: msg.to, name: msg.name, subject: msg.subject, html, text }
  if (!(await takeSlot(priority))) {
    if (priority >= 3) { await EmailOut.create({ ...base, status: 'skipped', reason: 'daily limit' }).catch(() => {}); return { status: 'skipped', reason: 'daily limit' } }
    await EmailOut.create({ ...base, status: 'queued', reason: 'daily limit', payload }).catch(() => {})
    return { status: 'queued', reason: 'daily limit' }
  }
  const out = await deliver(payload)
  if (out.ok) { await EmailOut.create({ ...base, status: 'sent', sentAt: new Date(), messageId: out.id }).catch(() => {}); return { status: 'sent' } }
  await giveBack()
  if (out.quota || out.retry) { await EmailOut.create({ ...base, status: 'queued', reason: out.error, payload }).catch(() => {}); return { status: 'queued', reason: out.error } }
  await EmailOut.create({ ...base, status: 'failed', reason: out.error }).catch(() => {})
  return { status: 'failed', reason: out.error }
}

/** Email a user by id. Fire-and-forget friendly. */
export async function emailUser(userId, msg) {
  if (!mailLive()) return { status: 'skipped', reason: 'email not set up' }
  const u = await User.findById(userId).select('email firstName').lean()
  if (!u?.email) return { status: 'skipped', reason: 'no such user' }
  const intro = msg.intro ?? (u.firstName ? `Hi ${u.firstName},` : undefined)
  const link = msg.link ? (msg.link.startsWith('http') ? msg.link : siteUrl(msg.link)) : undefined
  return queueMail({ ...msg, user: userId, to: u.email, name: u.firstName, intro, link })
}

/** Send emails held back by the daily limit, most important first, as soon as there is room (every 10 minutes). */
export async function flushQueue() {
  if (!mailLive()) return
  const list = await EmailOut.find({ status: 'queued' }).sort({ priority: 1, createdAt: 1 }).limit(40).select('+payload')
  for (const m of list) {
    if (!m.payload?.to) { m.status = 'failed'; m.reason = 'nothing to send'; await m.save(); continue }
    if (!(await takeSlot(m.priority))) break
    const out = await deliver(m.payload)
    if (out.ok) { m.status = 'sent'; m.sentAt = new Date(); m.messageId = out.id; m.payload = undefined; m.reason = undefined }
    else if (out.quota || out.retry) { await giveBack(); m.reason = out.error; await m.save(); break }
    else { await giveBack(); m.status = 'failed'; m.reason = out.error; m.payload = undefined }
    await m.save()
  }
}
export function startMailQueue() { setInterval(() => flushQueue().catch((e) => console.warn('[mail] queue', e.message)), 10 * 60e3).unref?.() }

/** Admin > Email: today's usage and the latest emails. */
export async function mailStats() {
  const d = await EmailDay.findById(day()).lean()
  const since = new Date(`${day()}T00:00:00Z`)
  const [queued, failedToday, skippedToday, recent] = await Promise.all([
    EmailOut.countDocuments({ status: 'queued' }),
    EmailOut.countDocuments({ status: 'failed', createdAt: { $gte: since } }),
    EmailOut.countDocuments({ status: 'skipped', reason: 'daily limit', createdAt: { $gte: since } }),
    EmailOut.find().sort({ createdAt: -1 }).limit(40).lean(),
  ])
  return { today: d?.sent || 0, limit: dailyLimit(), queued, failedToday, skippedToday, recent: recent.map((m) => ({ at: m.createdAt, kind: m.kind, to: mask(m.to), subject: m.subject, status: m.status, reason: m.reason })) }
}

/* ---------------------------------------------------------------- account emails */
/** Welcome + confirm-your-email, one email. The link is valid for 7 days. */
export async function sendWelcomeVerify(user) {
  const jwt = (await import('jsonwebtoken')).default
  const token = jwt.sign({ sub: String(user._id), purpose: 'verify', em: user.email }, config.jwtSecret, { expiresIn: '7d' })
  return queueMail({
    kind: 'verify', priority: PRIORITY.critical, user: user._id, to: user.email, name: user.firstName, dedupeMinutes: 1,
    subject: `Welcome to Cera Funded, ${user.firstName}! Confirm your email`,
    preheader: 'One click to confirm your email, then pick your first challenge.',
    badge: 'Welcome aboard', title: `Welcome, ${user.firstName} 👋`,
    intro: 'Your Cera Funded account is ready. Confirm your email so we can send your MT5 logins, certificates and payouts here.',
    cta: 'Confirm my email', link: siteUrl(`/verify-email?token=${encodeURIComponent(token)}`),
    body: 'What happens next:\n1. Pick a 1 Step or 2 Step challenge and pay in naira or USDT.\n2. Your MetaTrader 5 login arrives in minutes.\n3. Pass a step and get a certificate of achievement. Get funded and get paid in naira.',
    note: 'This link works for 7 days. If you didn\'t create a Cera Funded account, ignore this email.',
  })
}
