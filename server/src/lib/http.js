import jwt from 'jsonwebtoken'
import { randomInt, randomBytes } from 'node:crypto'
import { config } from '../config.js'
import { User } from '../models/index.js'

export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details }
}
export const bad = (msg, details) => new HttpError(400, msg, details)
export const notFound = (msg = 'Not found') => new HttpError(404, msg)
export const forbidden = (msg = 'Forbidden') => new HttpError(403, msg)

// wrap async route handlers so thrown errors reach the error middleware
export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

export function parse(schema, data) {
  const r = schema.safeParse(data)
  if (!r.success) throw bad('Please check the highlighted fields', r.error.flatten().fieldErrors)
  return r.data
}

/* ---------- auth ---------- */
const COOKIE = 'cera_token'
export function issueToken(res, user) {
  const token = jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: '14d' })
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: 14 * 864e5 })
  return token
}
export function clearToken(res) { res.clearCookie(COOKIE) }

// Buying, withdrawing, payout methods and KYC need a confirmed email (the link in the welcome email). Admins skip it.
export const VERIFIED_PATHS = ['/checkout', '/payouts', '/affiliate/withdraw', '/me/kyc', '/me/payout-methods']
export const requireVerified = (req, _res, next) => {
  if (req.method === 'GET' || !req.user || req.user.emailVerified !== false || req.user.role === 'admin') return next()
  next(new HttpError(403, 'Please confirm your email first. Check your inbox for the link from Cera Funded, or resend it from your dashboard.'))
}

export const auth = h(async (req, _res, next) => {
  const header = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null
  const token = req.cookies?.[COOKIE] || header
  if (!token) throw new HttpError(401, 'Please log in')
  let payload
  try { payload = jwt.verify(token, config.jwtSecret) } catch { throw new HttpError(401, 'Session expired, please log in again') }
  const user = await User.findById(payload.sub)
  if (!user) throw new HttpError(401, 'Account not found')
  req.user = user
  next()
})
export const adminOnly = (req, _res, next) => (req.user?.role === 'admin' ? next() : next(forbidden('Admins only')))

/* ---------- ids & time ---------- */
export const accountCode = () => `CF${randomInt(100000, 999999)}`
export const payoutRef = () => `PO${randomInt(10000, 99999)}`
export const certCode = () => `CERT${new Date().toISOString().slice(2, 10).replace(/\D/g, '')}${randomInt(1000, 9999)}`
export const purchaseRef = () => `CFP${Date.now().toString(36).toUpperCase()}${randomBytes(3).toString('hex').toUpperCase()}`
export const referral = (first) => `${first.replace(/[^a-z]/gi, '').slice(0, 6).toUpperCase()}${randomInt(100, 999)}`

// Trading day boundary is 00:00 WAT (UTC+1)
export const watDayKey = (d = new Date()) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10)
export const displayName = (u) => `${u.firstName} ${u.lastName?.[0] ? `${u.lastName[0]}.` : ''}`.trim()
