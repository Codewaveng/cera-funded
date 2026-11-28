// Read-only health check: shows each forex account's MT5 sync state from the database. Never prints passwords.
// Usage: node scripts/check-sync.js
import { connectDb, closeDb } from '../src/db.js'
import { TradingAccount } from '../src/models/index.js'

await connectDb()
const accts = await TradingAccount.find({ market: 'forex' }).sort({ createdAt: -1 }).limit(20).lean()
if (!accts.length) console.log('No forex accounts yet.')
for (const a of accts) {
  const m = a.mt5 || {}
  console.log([
    `${a._id}`, `status=${a.status}`, `login=${m.login || '-'}`, `server=${m.server || '-'}`,
    `state=${m.state || '-'}`, `syncedTo=${m.syncedTo ? new Date(m.syncedTo).toLocaleString() : '-'}`, `updated=${a.updatedAt ? new Date(a.updatedAt).toLocaleTimeString() : '-'}`,
    `balance=${a.balance ?? '-'}`, `equity=${a.equity ?? '-'}`, m.lastError ? `error="${m.lastError}"` : '',
  ].filter(Boolean).join('  '))
}
await closeDb()
