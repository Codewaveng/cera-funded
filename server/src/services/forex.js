// Forex challenges run on Exness MT5 demo accounts that Cera opens itself and hands to traders.
//
// Exness has no account API, so ops open demos in batches (one per challenge size) and load them
// into the MT5 pool (Mt5Slot). When a forex challenge is paid, the account is given a free slot of
// the right balance automatically and the trader sees the login, server and password in the dashboard.
//
// Tracking, in order of preference:
//   bridge   our free Python bridge (bridge/mt5_bridge.py) driving an MT5 terminal. MT5_BRIDGE_URL
//   metaapi  metaapi.cloud (paid). METAAPI_TOKEN
//   mock     neither set: a gentle random walk so the whole flow can be tested locally
import { TradingAccount, Mt5Slot, Fill, Purchase } from '../models/index.js'
import { config } from '../config.js'
import { bad } from '../lib/http.js'
import { evaluate, notify } from './risk.js'
import { watDayKey } from '../lib/http.js'
import { seal, open } from '../lib/secret.js'
import { sellWithoutDemo } from './plans.js'

export const provider = () => (config.mt5Bridge.url ? 'bridge' : config.metaapi.token ? 'metaapi' : 'mock')
export const mockMode = () => provider() === 'mock'
export const targetUsd = (sizeNgn) => Math.round(sizeNgn / config.usdNgn)
const TOLERANCE = 0.03 // a slot fits a challenge when its balance is within 3% of the target
// Exness demos can be in US dollars or in naira. A naira demo matches its challenge size 1:1 (₦50,000 demo = ₦50K
// challenge); a dollar demo matches at USD_NGN_RATE. ("balanceUsd" on a slot is its balance in its own currency.)
export const wantFor = (sizeNgn, currency) => (currency === 'NGN' ? sizeNgn : targetUsd(sizeNgn))
const fits = (balance, sizeNgn, currency) => { const w = wantFor(sizeNgn, currency); return balance >= w * (1 - TOLERANCE) && balance <= w * (1 + TOLERANCE) }
const range = (w) => ({ $gte: w * (1 - TOLERANCE), $lte: w * (1 + TOLERANCE) })
// An MT5 server name looks like "Exness-MT5Trial10": letters first, then letters, digits, dots, dashes. A value with
// @, $, & or brackets is a password typed into the wrong box, and that demo is never handed out.
export const SERVER_RE = /^[A-Za-z][A-Za-z0-9._-]{2,40}$/
export const looksLikeServer = (v) => SERVER_RE.test(String(v || '').trim())
const fitQuery = (sizeNgn) => ({ server: SERVER_RE, $or: [{ currency: 'NGN', balanceUsd: range(sizeNgn) }, { currency: { $ne: 'NGN' }, balanceUsd: range(targetUsd(sizeNgn)) }] })
const money = (n, currency) => (currency === 'NGN' ? `₦${Math.round(n).toLocaleString('en-NG')}` : `$${n}`)

/* ---------- bridge ---------- */
export async function bridge(path, body) {
  let r
  try {
    r = await fetch(config.mt5Bridge.url + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-bridge-key': config.mt5Bridge.key, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(180_000),
    })
  } catch (e) {
    throw new Error(`MT5 bridge unreachable at ${config.mt5Bridge.url}: ${e.cause?.code || e.message}`)
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || `MT5 bridge ${r.status}`)
  return data
}

/* ---------- MetaApi (paid, optional) ---------- */
const PROV = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai'
const CLIENT = () => `https://mt-client-api-v1.${config.metaapi.region}.agiliumtrade.ai`
async function metaapi(base, path, { method = 'GET', body } = {}) {
  const r = await fetch(base + path, {
    method,
    headers: { 'auth-token': config.metaapi.token, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  })
  const text = await r.text()
  const data = text ? JSON.parse(text) : {}
  if (!r.ok) throw new Error(data.message || `MetaApi ${r.status}`)
  return data
}

/* ---------- the pool ---------- */

/** Validate and store Exness demos. rows: [{ login, password, investorPassword?, server, balanceUsd? }] */
export async function addSlots(rows) {
  const out = []
  for (let row of rows) {
    const login = String(row.login).trim()
    let server = String(row.server || '').trim()
    try {
      // the password and server pasted the other way round: swap them back
      if (!looksLikeServer(server) && looksLikeServer(row.password)) { const pw = server; server = String(row.password).trim(); row = { ...row, password: pw } }
      if (!looksLikeServer(server)) throw new Error('Server should look like Exness-MT5Trial10. Check the columns: login, password, server')
      if (!/^\d{5,12}$/.test(login)) throw new Error('MT5 login is numbers only')
      if (!row.password) throw new Error('Master password is required')
      let balanceUsd = Number(row.balanceUsd) || 0
      let currency = String(row.currency || 'USD').toUpperCase()
      if (provider() === 'bridge') {
        const { account } = await bridge('/check', { login, password: row.password, server })
        if (!account.demo && !/trial|demo/i.test(account.server || server)) throw new Error(`Not a demo account (server ${account.server}). Only demo accounts go in the pool.`)
        if (!account.tradeAllowed) throw new Error('That password is read only. Use the master password.')
        if (account.equity !== account.balance) throw new Error('Account has open trades. Close them first.')
        balanceUsd = account.balance
        currency = String(account.currency || currency).toUpperCase()
      }
      if (!balanceUsd) throw new Error('balanceUsd is required when no bridge is running')
      const slot = await Mt5Slot.create({ login, server, balanceUsd, currency, passwordSealed: seal(row.password), investorSealed: row.investorPassword ? seal(row.investorPassword) : undefined, note: row.note })
      out.push({ login, server, balanceUsd, currency, ok: true, id: slot._id })
    } catch (e) {
      out.push({ login, server, ok: false, error: e.code === 11000 ? 'Already in the pool' : e.message })
    }
  }
  await assignPending() // waiting buyers get their login straight away
  return out
}

/** Put a used demo back in the pool after its balance was reset in the Exness personal area. */
export async function recycleSlot(id) {
  const s = await Mt5Slot.findById(id).select('+passwordSealed')
  if (!s) throw bad('No such slot')
  if (s.status === 'assigned') throw bad('Slot is still assigned to a live account')
  if (provider() === 'bridge') {
    const { account, positions } = await bridge('/snapshot', { login: s.login, password: open(s.passwordSealed), server: s.server, since: Math.floor(Date.now() / 1000) })
    if (positions.length) throw bad('Close the open trades on this demo first')
    s.balanceUsd = account.balance
    if (account.currency) s.currency = String(account.currency).toUpperCase()
  }
  s.status = 'free'
  s.account = undefined
  s.assignedAt = undefined
  await s.save()
  await assignPending()
  return s
}

// How many forex challenges of each size can still be sold right now: free demos at that balance,
// minus accounts already bought and waiting for one. A size at 0 is sold out until more demos are added.
export async function forexAvailability(sizes) {
  const [slots, waiting, paying] = await Promise.all([
    Mt5Slot.find({ status: 'free' }).select('balanceUsd currency').lean(),
    TradingAccount.find({ market: 'forex', status: { $in: ['provisioning', 'awaiting_link'] } }).select('size').lean(),
    // a payment in progress holds its demo (crypto: an hour, naira bank transfer: 30 minutes), so two buyers can't pay for the last one
    Purchase.find({ market: 'forex', status: 'pending', $or: [{ provider: 'paykassa', createdAt: { $gte: new Date(Date.now() - 3600e3) } }, { provider: 'alatpay', createdAt: { $gte: new Date(Date.now() - 30 * 60e3) } }] }).select('size').lean(),
  ])
  const out = {}
  for (const size of sizes) {
    const free = slots.filter((s) => fits(s.balanceUsd, size, s.currency)).length
    out[size] = Math.max(0, free - waiting.filter((w) => w.size === size).length - paying.filter((x) => x.size === size).length)
    if (sellWithoutDemo() && out[size] === 0) out[size] = 99 // admin chose to keep selling; the account waits for a demo
  }
  return out
}

export async function poolSummary() {
  const [slots, waiting] = await Promise.all([
    Mt5Slot.find().sort({ balanceUsd: 1, createdAt: 1 }).lean(),
    TradingAccount.find({ market: 'forex', status: { $in: ['provisioning', 'awaiting_link'] } }).select('code size createdAt').lean(),
  ])
  const by = {}
  for (const s of slots) {
    const cur = s.currency === 'NGN' ? 'NGN' : 'USD'
    const k = `${cur}:${Math.round(s.balanceUsd)}`
    by[k] ??= { balanceUsd: Math.round(s.balanceUsd), currency: cur, sizeNgn: cur === 'NGN' ? Math.round(s.balanceUsd) : Math.round(s.balanceUsd * config.usdNgn), free: 0, assigned: 0, used: 0, broken: 0 }
    by[k][s.status]++
  }
  return {
    provider: provider(),
    usdNgn: config.usdNgn,
    sizes: by,
    waiting: waiting.map((a) => ({ code: a.code, size: a.size, needsUsd: targetUsd(a.size), since: a.createdAt })),
    slots: slots.map(({ passwordSealed, investorSealed, ...s }) => s),
  }
}

/** Give a forex account a free demo of the right balance. Returns true when assigned. */
export async function assignSlot(acct, onlyId) {
  for (let attempt = 0; attempt < (onlyId ? 1 : 5); attempt++) {
    const slot = await Mt5Slot.findOneAndUpdate(
      onlyId ? { _id: onlyId, status: 'free' } : { status: 'free', ...fitQuery(acct.size) },
      { $set: { status: 'assigned', account: acct._id, assignedAt: new Date() } },
      { sort: { createdAt: 1 }, new: true },
    ).select('+passwordSealed +investorSealed')
    if (!slot) return false
    const want = wantFor(acct.size, slot.currency)
    let startUsd = slot.balanceUsd
    if (provider() === 'bridge') {
      try {
        const { account, positions } = await bridge('/snapshot', { login: slot.login, password: open(slot.investorSealed || slot.passwordSealed), server: slot.server, since: Math.floor(Date.now() / 1000) })
        if (positions.length || Math.abs(account.balance - want) > want * TOLERANCE) throw new Error(`Demo is not clean (balance ${account.balance}, ${positions.length} open)`)
        startUsd = account.balance
      } catch (e) {
        await Mt5Slot.updateOne({ _id: slot._id }, { $set: { status: 'broken', note: e.message }, $unset: { account: 1, assignedAt: 1 } })
        console.warn(`[forex] slot ${slot.login} failed its check, marked broken: ${e.message}`)
        continue
      }
    }
    // Without a bridge on this server (the live site on Render) the login is still handed out at once and recorded as a
    // bridge account, so the PC worker starts tracking it the moment it runs. Mock is only for local testing.
    const prov = provider() === 'mock' && !config.forexWorker ? 'bridge' : provider()
    acct.mt5 = {
      login: slot.login, server: slot.server, provider: prov, slot: slot._id,
      metaapiAccountId: prov === 'mock' ? `mock_${slot.login}` : undefined,
      tradePasswordSealed: slot.passwordSealed,
      fxRate: acct.size / startUsd, startUsd, currency: slot.currency === 'NGN' ? 'NGN' : 'USD', linkedAt: new Date(), syncedTo: Math.floor(Date.now() / 1000),
      state: prov === 'mock' ? 'mock' : provider() === prov ? 'connected' : 'waiting_sync', lastError: null,
    }
    acct.status = 'active'
    acct.history.push({ at: new Date(), event: 'mt5-assigned', note: `${slot.server} ${slot.login}` })
    await acct.save()
    await notify(acct.user, 'account', `${acct.code} MT5 login is ready`, `Exness server ${slot.server}, login ${slot.login}. Your password is on the account page. Log in to MT5 and start trading.`, { email: { kind: 'mt5', priority: 1, badge: 'Login ready', subject: `Your MT5 login for ${acct.code} is ready`, title: 'Your MT5 login is ready 🚀', body: 'Open MetaTrader 5, choose File > Login to Trade Account, and use the details below. Your password is on your account page.', details: [['Account', acct.code], ['Broker server', slot.server], ['MT5 login', slot.login], ['Password', 'On your account page']], cta: 'See my login and rules', link: `/dashboard/accounts/${acct.code}`, note: 'For your security we never send passwords by email.' } })
    return true
  }
  return false
}

let assigning = false
/** Hand out slots to every forex account still waiting for one. */
export async function assignPending() {
  if (assigning) return
  assigning = true
  try {
    const waiting = await TradingAccount.find({ market: 'forex', status: { $in: ['provisioning', 'awaiting_link'] } }).sort({ createdAt: 1 })
    for (const a of waiting) {
      const ok = await assignSlot(a)
      if (!ok && a.status === 'provisioning') {
        a.status = 'awaiting_link'
        await a.save()
        console.warn(`[forex] ${a.code} is waiting: no free Exness demo of ₦${a.size.toLocaleString('en-NG')} (or $${targetUsd(a.size)}) in the pool`)
      }
    }
  } finally { assigning = false }
}

/** Admin fallback: attach a specific demo by hand. */
export async function linkMt5(acct, { login, investorPassword, password, server }) {
  if (acct.market !== 'forex') throw bad('Only forex accounts link to MT5')
  // linking checks the demo through MT5, which only the Windows PC worker can reach
  if (!config.forexWorker || provider() !== 'bridge') throw bad('Linking runs on the Windows PC worker. Add this demo in MT5 pool instead: waiting accounts get it automatically within a minute while the PC worker is on.')
  if (!['awaiting_link', 'active', 'provisioning'].includes(acct.status)) throw bad(`Account is ${acct.status}`)
  const row = { login, server, password: password || investorPassword, investorPassword, balanceUsd: targetUsd(acct.size) }
  const [res] = await addSlots([row]) // validates through the bridge and pools it
  if (!res.ok && res.error !== 'Already in the pool') throw bad(res.error)
  const slot = await Mt5Slot.findOne({ login: String(login), server })
  if (slot.status !== 'free' && String(slot.account) !== String(acct._id)) throw bad('That demo is already in use')
  if (String(slot.account) === String(acct._id)) return acct
  if (!fits(slot.balanceUsd, acct.size, slot.currency)) throw bad(`Demo balance is ${money(slot.balanceUsd, slot.currency)}, this challenge needs ${money(wantFor(acct.size, slot.currency), slot.currency)}`)
  if (!(await assignSlot(acct, slot._id))) throw bad('That demo failed its check')
  return acct
}

/* ---------- reading accounts ---------- */
async function creds(acct, master = false) {
  const slot = await Mt5Slot.findById(acct.mt5.slot).select('+passwordSealed +investorSealed')
  if (!slot) throw new Error('MT5 slot is missing')
  return { login: slot.login, server: slot.server, password: open(master ? slot.passwordSealed : slot.investorSealed || slot.passwordSealed) }
}

async function readMt5(acct) {
  const p = acct.mt5.provider || (acct.mt5.metaapiAccountId?.startsWith('mock_') ? 'mock' : 'metaapi')
  if (p === 'bridge') {
    const since = (acct.mt5.syncedTo || Math.floor(acct.mt5.linkedAt / 1000)) - 60
    const snap = await bridge('/snapshot', { ...(await creds(acct)), since })
    return { balance: snap.account.balance, equity: snap.account.equity, openPositions: snap.positions.length, deals: snap.deals, opens: snap.opens || {} }
  }
  if (p === 'mock') {
    const drift = (Math.random() - 0.47) * 0.004
    const balanceUsd = (acct.balance / acct.mt5.fxRate) * (1 + drift * 0.5)
    return { balance: balanceUsd, equity: balanceUsd * (1 + drift * 0.5), openPositions: Math.random() > 0.5 ? 1 : 0, tradedToday: Math.random() > 0.6 }
  }
  const id = acct.mt5.metaapiAccountId
  const [info, positions] = await Promise.all([
    metaapi(CLIENT(), `/users/current/accounts/${id}/account-information`),
    metaapi(CLIENT(), `/users/current/accounts/${id}/positions`),
  ])
  const from = new Date(Date.now() - 864e5).toISOString()
  const deals = await metaapi(CLIENT(), `/users/current/accounts/${id}/history-deals/time/${from}/${new Date().toISOString()}`).catch(() => [])
  const tradedToday = deals.some((d) => d.type?.startsWith('DEAL_TYPE_BUY') || d.type?.startsWith('DEAL_TYPE_SELL'))
  return { balance: info.balance, equity: info.equity, openPositions: positions.length, tradedToday }
}

/** Store MT5 deals as fills (journal, stats, trade history) and mark trading days. */
async function storeDeals(acct, deals, opens) {
  const rate = acct.mt5.fxRate
  const linked = Math.floor(new Date(acct.mt5.linkedAt).getTime() / 1000) - 5
  const days = new Set()
  let maxT = acct.mt5.syncedTo || 0
  for (const d of deals) {
    if (d.time < linked) continue
    maxT = Math.max(maxT, d.time)
    if (d.kind !== 'trade') continue
    days.add(watDayKey(new Date(d.time * 1000)))
    const closing = d.entry !== 'in'
    const posSide = closing ? (d.side === 'long' ? 'short' : 'long') : d.side
    const o = opens[String(d.position)]
    const net = (d.profit + (d.commission || 0) + (d.swap || 0) + (d.fee || 0)) * rate
    await Fill.updateOne(
      { account: acct._id, ext: String(d.ticket) },
      { $setOnInsert: {
        account: acct._id, ext: String(d.ticket), coin: d.symbol, side: posSide,
        action: `${closing ? 'Close' : 'Open'} ${posSide}`,
        price: d.price, qty: d.volume, fee: -((d.commission || 0) + (d.fee || 0)) * rate, realized: net,
        entry: closing ? o?.price : d.price, openedAt: closing && o ? new Date(o.time * 1000) : undefined,
        reason: 'MT5', createdAt: new Date(d.time * 1000),
      } },
      { upsert: true, timestamps: false },
    )
  }
  const set = { 'mt5.syncedTo': maxT }
  await TradingAccount.updateOne({ _id: acct._id }, { $set: set, ...(days.size ? { $addToSet: { tradingDays: { $each: [...days] } } } : {}) })
}

export async function closeMt5(acct, reason = 'Cera risk') {
  if ((acct.mt5?.provider) !== 'bridge') return null
  return bridge('/close-all', { ...(await creds(acct, true)), reason })
}

async function retireSlot(acct, why) {
  if (!acct.mt5?.slot) return
  await Mt5Slot.updateOne({ _id: acct.mt5.slot, status: 'assigned' }, { $set: { status: 'used', note: `${acct.code} ${why}` } })
}

export async function syncAccount(acct) {
  if (!acct.mt5?.login) return { status: acct.status }
  const slotId = acct.mt5.slot
  try {
    const r = await readMt5(acct)
    if (r.deals) await storeDeals(acct, r.deals, r.opens)
    if (r.tradedToday) await TradingAccount.updateOne({ _id: acct._id }, { $addToSet: { tradingDays: watDayKey() } })
    await TradingAccount.updateOne({ _id: acct._id }, { $set: { lastSyncedAt: new Date(), 'mt5.state': acct.mt5.provider === 'mock' ? 'mock' : 'connected', 'mt5.lastError': null } })
    const toNgn = (usd) => usd * acct.mt5.fxRate
    const out = await evaluate(acct._id, {
      balance: toNgn(r.balance), equity: toNgn(r.equity), hasOpen: r.openPositions > 0,
      closeAll: (a) => closeMt5(a, 'Cera breach').catch((e) => console.error(`[forex] could not flatten ${a.code}: ${e.message}`)),
    })
    if (out.status === 'breached' || out.event === 'phase2' || out.event === 'funded') {
      await retireSlot({ ...acct.toObject(), mt5: { slot: slotId } }, out.event || 'breached')
      if (out.event) await assignPending() // next phase gets a fresh demo straight away
    }
    return out
  } catch (e) {
    await TradingAccount.updateOne({ _id: acct._id }, { $set: { 'mt5.lastError': e.message, 'mt5.state': 'error' } })
    return { error: e.message }
  }
}

/** True when this instance can read the pool's sealed passwords (same SECRETS_KEY as the live site). */
export async function canReadPool() {
  const s = await Mt5Slot.findOne({ passwordSealed: { $ne: null } }).select('+passwordSealed').lean()
  if (!s) return true
  try { open(s.passwordSealed); return true } catch { return false }
}

export async function startForexSync() {
  // A wrong SECRETS_KEY would fail every demo's check and mark the whole pool broken, so stop here instead.
  if (!(await canReadPool())) {
    console.error('[forex] NOT STARTED: this SECRETS_KEY cannot read the MT5 pool passwords. Copy SECRETS_KEY exactly from Render (or JWT_SECRET if Render has no SECRETS_KEY).')
    return
  }
  let running = false
  const run = async () => {
    if (running) return
    running = true
    try {
      await assignPending()
      const accts = await TradingAccount.find({ market: 'forex', status: 'active', 'mt5.login': { $exists: true, $ne: null } })
      for (const a of accts) await syncAccount(a)
    } finally { running = false }
  }
  setTimeout(() => run().catch((e) => console.error('[forex] sync failed', e.message)), 5_000)
  setInterval(() => run().catch((e) => console.error('[forex] sync failed', e.message)), 60_000)
  const label = { bridge: `MT5 bridge at ${config.mt5Bridge.url}`, metaapi: 'MetaApi live', mock: 'mock mode, set MT5_BRIDGE_URL for live Exness tracking' }[provider()]
  console.log(`[forex] MT5 sync every 60s (${label})`)
}

/** Fix demos added with the password and server the wrong way round (password in the Server box). Passwords stay sealed. */
export async function repairSlots() {
  const bad = await Mt5Slot.find({ status: 'free', server: { $not: SERVER_RE } }).select('+passwordSealed')
  let fixed = 0
  for (const s of bad) {
    let pw
    try { pw = open(s.passwordSealed) } catch { continue }
    if (!looksLikeServer(pw)) continue
    try { await Mt5Slot.updateOne({ _id: s._id }, { $set: { server: pw.trim(), passwordSealed: seal(s.server) } }); fixed++ }
    catch (e) { console.warn(`[forex] could not fix demo ${s.login}: ${e.message}`) }
  }
  if (fixed) console.log(`[forex] fixed ${fixed} demo(s) whose password and server were swapped`)
  return { fixed, stillBad: bad.length - fixed }
}

/** The live site (no MT5 bridge): hand pooled demos to waiting buyers every minute. Tracking stays with the PC worker. */
export function startAssignLoop() {
  const run = () => repairSlots().then(() => assignPending()).catch((e) => console.error('[forex] assigning failed', e.message))
  setTimeout(run, 5_000)
  setInterval(run, 60_000)
  console.log('[forex] handing out MT5 demos from the pool every 60s')
}

/** Admin: the trader's demo can't be logged into (wrong password, expired). Retire it and hand out a fresh one. */
export async function replaceDemo(acct, by) {
  if (acct.market !== 'forex' || !acct.mt5?.login) throw bad('This account has no MT5 demo to replace')
  if (acct.status !== 'active') throw bad(`Account is ${acct.status}`)
  if (Math.round(acct.balance) !== Math.round(acct.size) || Math.round(acct.equity) !== Math.round(acct.size)) throw bad('This account has already traded, so a fresh demo would reset its progress. Fix the demo password instead.')
  const old = acct.mt5.login
  if (acct.mt5.slot) await Mt5Slot.updateOne({ _id: acct.mt5.slot }, { $set: { status: 'broken', note: `replaced on ${acct.code}: ${acct.mt5.lastError || 'by admin'}` }, $unset: { account: 1, assignedAt: 1 } })
  acct.mt5 = undefined
  acct.status = 'provisioning'
  acct.history.push({ at: new Date(), event: 'mt5-replaced', note: `${old} retired${by ? ` by ${by}` : ''}` })
  await acct.save()
  await assignPending()
  return TradingAccount.findById(acct._id).lean()
}
