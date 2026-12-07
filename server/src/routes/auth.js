import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { User } from '../models/index.js'
import { config } from '../config.js'
import { h, parse, bad, issueToken, clearToken, auth, referral, HttpError } from '../lib/http.js'
import { findReferrer } from '../services/affiliates.js'
import { sendMail, siteUrl, mailLive } from '../services/mailer.js'

const r = Router()
const limiter = rateLimit({ windowMs: 15 * 60e3, limit: 30, standardHeaders: true, legacyHeaders: false })

const Signup = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().email(),
  password: z.string().min(8).max(200),
  country: z.string().length(2).default('NG'),
  ref: z.string().trim().max(20).optional(),
})

r.post('/signup', limiter, h(async (req, res) => {
  const d = parse(Signup, req.body)
  if (await User.exists({ email: d.email.toLowerCase() })) throw bad('An account with this email already exists')
  const found = d.ref ? await findReferrer(d.ref) : null
  const referredBy = found?.user._id
  const user = await User.create({
    firstName: d.firstName, lastName: d.lastName, email: d.email, country: d.country,
    passwordHash: await bcrypt.hash(d.password, 12),
    referralCode: referral(d.firstName), referredBy, referredCode: found?.code,
    role: config.admins.includes(d.email.toLowerCase()) ? 'admin' : 'trader',
  })
  issueToken(res, user)
  sendMail({ to: user.email, name: user.firstName, subject: 'Welcome to Cera Funded', title: `Welcome, ${user.firstName}`,
    body: `Your Cera Funded account is ready.\n\nPick a 1 Step or 2 Step challenge, pay in naira, and get your MetaTrader 5 login in minutes. One rule: a trailing drawdown. Pass a step and you get a certificate of achievement.`,
    cta: 'Start a challenge', link: siteUrl('/dashboard/new-challenge') }).catch(() => {})
  res.status(201).json({ user: user.toPublic() })
}))

r.post('/login', limiter, h(async (req, res) => {
  const d = parse(z.object({ email: z.string().email(), password: z.string().min(1) }), req.body)
  const user = await User.findOne({ email: d.email.toLowerCase() }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(d.password, user.passwordHash))) throw new HttpError(401, 'Email or password is incorrect')
  issueToken(res, user)
  res.json({ user: user.toPublic() })
}))

r.post('/logout', (req, res) => { clearToken(res); res.json({ ok: true }) })

r.get('/me', auth, (req, res) => res.json({ user: req.user.toPublic() }))

// Password reset: a 30-minute link by email (Brevo). The token carries a fingerprint of the current password, so it
// stops working once the password changes. Same answer whether or not the email exists, so accounts can't be probed.
const pwMark = (hash) => String(hash || '').slice(-12)
r.post('/forgot', limiter, h(async (req, res) => {
  const { email } = parse(z.object({ email: z.string().email() }), req.body)
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash')
  const out = { ok: true }
  if (user) {
    const jwt = (await import('jsonwebtoken')).default
    const token = jwt.sign({ sub: String(user._id), purpose: 'reset', pw: pwMark(user.passwordHash) }, config.jwtSecret, { expiresIn: '30m' })
    const link = siteUrl(`/reset-password?token=${encodeURIComponent(token)}`)
    if (mailLive()) {
      sendMail({ to: user.email, name: user.firstName, subject: 'Reset your Cera Funded password', title: 'Reset your password',
        body: `Hi ${user.firstName},\n\nSomeone (hopefully you) asked to reset your Cera Funded password. The link works for 30 minutes.\n\nIf you didn't ask for this, ignore this email; your password stays the same.`,
        cta: 'Choose a new password', link }).then((sent) => { if (!sent.ok) console.warn('[auth] reset email not sent:', sent.error) })
    }
    if (!config.isProd) out.devResetToken = token
  }
  res.json(out)
}))

r.post('/reset', limiter, h(async (req, res) => {
  const d = parse(z.object({ token: z.string(), password: z.string().min(8) }), req.body)
  const jwt = (await import('jsonwebtoken')).default
  let p
  try { p = jwt.verify(d.token, config.jwtSecret) } catch { throw bad('Reset link expired') }
  if (p.purpose !== 'reset') throw bad('Invalid reset link')
  const u = await User.findById(p.sub).select('+passwordHash')
  if (!u || (p.pw && p.pw !== pwMark(u.passwordHash))) throw bad('This reset link was already used. Ask for a new one.')
  await User.updateOne({ _id: p.sub }, { $set: { passwordHash: await bcrypt.hash(d.password, 12) } })
  res.json({ ok: true })
}))

export default r
