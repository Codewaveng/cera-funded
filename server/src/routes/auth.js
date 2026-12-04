import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { User } from '../models/index.js'
import { config } from '../config.js'
import { h, parse, bad, issueToken, clearToken, auth, referral, HttpError } from '../lib/http.js'
import { findReferrer } from '../services/affiliates.js'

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

// Password reset: issue a short lived token. Email delivery is not wired yet, so in dev we return the link.
r.post('/forgot', limiter, h(async (req, res) => {
  const { email } = parse(z.object({ email: z.string().email() }), req.body)
  const user = await User.findOne({ email: email.toLowerCase() })
  const out = { ok: true }
  if (user && !config.isProd) {
    const jwt = (await import('jsonwebtoken')).default
    out.devResetToken = jwt.sign({ sub: String(user._id), purpose: 'reset' }, config.jwtSecret, { expiresIn: '30m' })
  }
  res.json(out)
}))

r.post('/reset', limiter, h(async (req, res) => {
  const d = parse(z.object({ token: z.string(), password: z.string().min(8) }), req.body)
  const jwt = (await import('jsonwebtoken')).default
  let p
  try { p = jwt.verify(d.token, config.jwtSecret) } catch { throw bad('Reset link expired') }
  if (p.purpose !== 'reset') throw bad('Invalid reset link')
  await User.updateOne({ _id: p.sub }, { $set: { passwordHash: await bcrypt.hash(d.password, 12) } })
  res.json({ ok: true })
}))

export default r
