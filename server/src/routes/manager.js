// Affiliate managers: look after their own group of pro affiliates and ask for accounts (the admin approves).
// The admin can use every route here too.
import { Router } from 'express'
import { z } from 'zod'
import { User, AccountGrant } from '../models/index.js'
import { h, parse, bad, notFound, forbidden, auth, displayName } from '../lib/http.js'
import { affiliateStats, setPro, removePro, teamStats, MANAGER_MAX_RATE } from '../services/affiliates.js'
import { SIZES } from '../services/plans.js'
import { notify } from '../services/risk.js'

const r = Router()
r.use(auth, (req, _res, next) => (['affiliate_manager', 'admin'].includes(req.user.role) ? next() : next(forbidden('Affiliate managers only'))))

const isAdmin = (req) => req.user.role === 'admin'
const byEmail = async (email) => {
  const u = await User.findOne({ email: String(email || '').trim().toLowerCase() })
  if (!u) throw notFound('No Cera account with that email. Ask them to sign up first.')
  return u
}
// a manager may only touch their own affiliates
const mine = async (req, id) => {
  const u = await User.findById(id)
  if (!u || !u.affiliate?.pro) throw notFound('Affiliate not found')
  if (!isAdmin(req) && String(u.affiliate.manager) !== String(req.user._id)) throw forbidden('This affiliate is managed by someone else')
  return u
}
const wrap = (fn) => h(async (req, res) => { try { await fn(req, res) } catch (e) { if (e.status) throw e; throw bad(e.message) } })

r.get('/overview', h(async (req, res) => {
  const team = await User.find({ 'affiliate.pro': true, 'affiliate.manager': req.user._id })
  const grants = await AccountGrant.find({ requestedBy: req.user._id }).populate('user', 'firstName lastName email').sort({ createdAt: -1 }).limit(50).lean()
  res.json({ ...(await teamStats(team)), grants, maxRate: isAdmin(req) ? 50 : MANAGER_MAX_RATE, sizes: SIZES, me: { name: displayName(req.user), email: req.user.email } })
}))

r.get('/affiliates/:id', h(async (req, res) => {
  const u = await mine(req, req.params.id)
  res.json({ affiliate: { id: u._id, name: `${u.firstName} ${u.lastName}`, email: u.email }, stats: await affiliateStats(u) })
}))

// Assign someone as a pro affiliate in my group
r.post('/affiliates', wrap(async (req, res) => {
  const d = parse(z.object({ email: z.string().email(), rate: z.number().min(0).max(50).optional(), codes: z.union([z.string(), z.array(z.string())]).optional() }), req.body)
  const u = await byEmail(d.email)
  if (u.role !== 'trader') throw bad('Managers and admins cannot be assigned as affiliates')
  if (u.affiliate?.pro && u.affiliate.manager && String(u.affiliate.manager) !== String(req.user._id) && !isAdmin(req)) throw bad('This person is already an affiliate in another manager\'s group')
  await setPro(u, { rate: d.rate, codes: d.codes, managerId: req.user._id, by: req.user.email, maxRate: isAdmin(req) ? 50 : MANAGER_MAX_RATE })
  await notify(u._id, 'system', 'You are now a Cera partner affiliate', `${displayName(req.user)} added you as a partner affiliate at ${u.affiliate.rate}% commission. Your affiliate page now has custom links and full tracking.`)
  res.status(201).json({ ok: true })
}))

r.put('/affiliates/:id', wrap(async (req, res) => {
  const d = parse(z.object({ rate: z.number().min(0).max(50).optional(), codes: z.union([z.string(), z.array(z.string())]).optional() }), req.body)
  const u = await mine(req, req.params.id)
  await setPro(u, { rate: d.rate, codes: d.codes, by: req.user.email, maxRate: isAdmin(req) ? 50 : MANAGER_MAX_RATE })
  res.json({ ok: true, affiliate: u.affiliate })
}))

r.delete('/affiliates/:id', h(async (req, res) => {
  const u = await mine(req, req.params.id)
  await removePro(u)
  res.json({ ok: true })
}))

// Ask for an account for a trader or affiliate. Nothing is created until the admin approves it.
r.post('/grants', h(async (req, res) => {
  const d = parse(z.object({ email: z.string().email(), model: z.enum(['two-step', 'one-step', 'instant']), size: z.number().int(), phase: z.enum(['phase1', 'phase2', 'funded']).optional(), note: z.string().max(500).optional() }), req.body)
  if (!SIZES.includes(d.size)) throw bad('Pick one of the account sizes')
  const u = await byEmail(d.email)
  if (await AccountGrant.countDocuments({ requestedBy: req.user._id, status: 'pending' }) >= 20) throw bad('You have 20 requests waiting. Ask the admin to review them first.')
  const g = await AccountGrant.create({ user: u._id, requestedBy: req.user._id, market: 'forex', model: d.model, size: d.size, phase: d.phase, note: d.note })
  res.status(201).json({ grant: g })
}))

export default r
