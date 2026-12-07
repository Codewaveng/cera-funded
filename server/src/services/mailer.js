// Email through Brevo's HTTPS API (not SMTP: Render's free plan blocks outgoing SMTP ports).
//   POST https://api.brevo.com/v3/smtp/email   header api-key: <Brevo API key>
// The key, sender address and name are entered in Admin > Email (services/settings.js), sealed like payment keys.
// Sending never throws into the caller: a failed email is logged and the action that triggered it still succeeds.
import { User } from '../models/index.js'
import { config } from '../config.js'
import { brevoCreds } from './settings.js'

const API = 'https://api.brevo.com/v3/smtp/email'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// links in emails use the site address from Admin > Email (default https://cera.ng), the same on every server
export const siteUrl = (path = '/') => `${String(brevoCreds().siteUrl || config.clientOrigin || '').replace(/\/$/, '')}${path}`

/** Branded HTML email: dark green header, white card, one lime button. Inline styles so every mail app shows it right. */
export function template({ title, body, cta, link, preheader }) {
  const paras = String(body || '').split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334039">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
  const button = cta && link ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px"><tr><td style="border-radius:999px;background:#C8F542"><a href="${esc(link)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#04110B;text-decoration:none;border-radius:999px">${esc(cta)}</a></td></tr></table>` : ''
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eef2ef;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || body).slice(0, 140)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ef;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:#04170E;border-radius:18px 18px 0 0;padding:22px 28px">
  <span style="display:inline-block;width:30px;height:30px;border-radius:8px;background:#0FB863;color:#fff;font-weight:800;font-size:18px;line-height:30px;text-align:center;vertical-align:middle">C</span>
  <span style="font-size:19px;font-weight:700;color:#ffffff;vertical-align:middle;margin-left:8px">cera</span><span style="font-size:19px;color:#6BE3A2;vertical-align:middle;margin-left:4px">funded</span>
</td></tr>
<tr><td style="background:#ffffff;padding:30px 28px 24px;border-radius:0 0 18px 18px">
  <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0A1510">${esc(title)}</h1>
  ${paras}${button}
  ${link ? `<p style="margin:18px 0 0;font-size:12px;color:#7A857F">If the button doesn't work, open: <a href="${esc(link)}" style="color:#079650">${esc(link)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:18px 8px;text-align:center;font-size:12px;line-height:1.6;color:#7A857F">
  You get this email because you have a Cera Funded account.<br>
  <a href="${esc(siteUrl('/dashboard/settings'))}" style="color:#079650">Email settings</a> · <a href="${esc(siteUrl('/'))}" style="color:#079650">${esc(siteUrl('/').replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
</td></tr>
</table></td></tr></table></body></html>`
}

export const mailLive = () => { const c = brevoCreds(); return Boolean(c.apiKey && c.senderEmail) }

/** Send one email. Returns { ok, id?, error? }. */
export async function sendMail({ to, name, subject, title, body, cta, link, html, text }) {
  const c = brevoCreds()
  if (!c.apiKey || !c.senderEmail) return { ok: false, error: 'Email is not set up (Admin > Email)' }
  if (!to) return { ok: false, error: 'No recipient' }
  const payload = {
    sender: { email: c.senderEmail, name: c.senderName || 'Cera Funded' },
    to: [{ email: to, ...(name ? { name } : {}) }],
    subject,
    htmlContent: html || template({ title: title || subject, body, cta, link }),
    textContent: text || `${title || subject}\n\n${body || ''}${link ? `\n\n${cta || 'Open'}: ${link}` : ''}\n\nCera Funded · ${siteUrl('/')}`,
    ...(c.replyTo ? { replyTo: { email: c.replyTo } } : {}),
  }
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'api-key': c.apiKey, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      const why = data?.message || data?.code || ''
      const error = r.status === 401
        ? (c.apiKey.startsWith('xsmtpsib-') ? 'That is a Brevo SMTP key. Paste an API key instead (Brevo > SMTP & API > API keys, starts with xkeysib-).'
          : /ip/i.test(why) ? `Brevo blocked this server's IP address: ${why}. In Brevo > Security > Authorized IPs, turn off IP blocking for API keys.`
          : `Brevo refused the API key${why ? `: ${why}` : ''}. Make sure you pasted the API key (starts with xkeysib-), not the SMTP key.`)
        : `Brevo answered ${r.status}${why ? `: ${why}` : ''}`
      console.warn(`[mail] to ${to.replace(/(.).*@/, '$1***@')} failed: ${error}`)
      return { ok: false, error }
    }
    return { ok: true, id: data.messageId }
  } catch (e) {
    console.warn('[mail] send failed', e.message)
    return { ok: false, error: `Could not reach Brevo: ${e.message}` }
  }
}

/** Email a user by id with the branded template. Fire-and-forget friendly. */
export async function emailUser(userId, { subject, title, body, cta, link }) {
  if (!mailLive()) return { ok: false, error: 'Email is not set up' }
  const u = await User.findById(userId).select('email firstName').lean()
  if (!u?.email) return { ok: false, error: 'No such user' }
  const hello = u.firstName ? `Hi ${u.firstName},\n\n` : ''
  return sendMail({ to: u.email, name: u.firstName, subject, title, body: hello + body, cta, link: link ? (link.startsWith('http') ? link : siteUrl(link)) : undefined })
}
