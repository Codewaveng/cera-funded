// Manage the Exness demo pool from the command line.
//
//   npm run pool                      show free / assigned / used demos per balance and who is waiting
//   npm run pool -- add demos.csv     add demos (csv columns: login,password,server[,investorPassword][,balanceUsd])
//   npm run pool -- recycle 12345678  put a used demo back after resetting its balance in Exness
//   npm run pool -- retire 12345678   take a demo out of the pool
//
// With MT5_BRIDGE_URL set, every demo is logged into and checked (demo, master password, balance)
// before it goes in. The csv holds passwords: delete it once the import is done.
import { readFileSync, appendFileSync } from 'node:fs'
import { connectDb, closeDb } from '../src/db.js'
import { Mt5Slot } from '../src/models/index.js'
import { addSlots, recycleSlot, poolSummary, targetUsd } from '../src/services/forex.js'
import { SIZES } from '../src/services/plans.js'

const [cmd = 'list', arg] = process.argv.slice(2)
const money = (n, c) => `${c === 'NGN' ? '₦' : '$'}${Number(n).toLocaleString('en-US')}`
await connectDb()
try {
  if (cmd === 'add') {
    const lines = readFileSync(arg, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    const NAMES = { investorpassword: 'investorPassword', balanceusd: 'balanceUsd' }
    const head = lines[0].toLowerCase().includes('login')
      ? lines.shift().split(',').map((s) => NAMES[s.trim().toLowerCase()] || s.trim().toLowerCase())
      : ['login', 'password', 'server', 'investorPassword', 'balanceUsd']
    const rows = lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [head[i], v.trim()]).filter(([k, v]) => k && v)))
    // one at a time so progress shows; results (never passwords) also go to pool-import.log
    const log = (s) => { console.log(s); appendFileSync(new URL('../pool-import.log', import.meta.url), `${new Date().toISOString()} ${s.trim()}\n`) }
    log(`import ${rows.length} demos from ${arg}`)
    for (const [n, row] of rows.entries()) {
      console.log(`  checking ${n + 1}/${rows.length}  ${row.login} on ${row.server} ...`)
      const [r] = await addSlots([row])
      log(r.ok ? `  added   ${r.login}  ${r.server}  ${money(r.balanceUsd, r.currency)}` : `  skipped ${r.login}  ${r.error}`)
    }
  } else if (cmd === 'recycle' || cmd === 'retire') {
    const s = await Mt5Slot.findOne({ login: String(arg) })
    if (!s) throw new Error(`No demo ${arg} in the pool`)
    if (cmd === 'recycle') { const r = await recycleSlot(s._id); console.log(`  ${arg} is free again at ${money(r.balanceUsd, r.currency)}`) }
    else { if (s.status === 'assigned') throw new Error('Still assigned to a live account'); s.status = 'broken'; s.note = 'retired'; await s.save(); console.log(`  ${arg} retired`) }
  }
  const p = await poolSummary()
  console.log(`\nTracking: ${p.provider}   rate: ₦${p.usdNgn}/$`)
  console.log('\nDemo balance to open per challenge size:')
  for (const n of SIZES) {
    const k = targetUsd(n)
    const row = Object.values(p.sizes).find((s) => Math.abs(s.balanceUsd - k) <= k * 0.03) || { free: 0, assigned: 0, used: 0 }
    console.log(`  ₦${n.toLocaleString('en-NG').padEnd(11)} $${String(k).padEnd(6)} free ${row.free}  in use ${row.assigned}  used ${row.used}`)
  }
  if (p.waiting.length) console.log(`\nWaiting for a demo: ${p.waiting.map((w) => `${w.code} ($${w.needsUsd})`).join(', ')}`)
  else console.log('\nNobody is waiting for a demo.')
} catch (e) {
  console.error(`Error: ${e.message}`)
  process.exitCode = 1
} finally {
  await closeDb()
}
