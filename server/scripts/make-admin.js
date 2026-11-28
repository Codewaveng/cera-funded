// Give an existing Cera account admin rights (or take them away).
// Usage:  npm run make-admin -- you@example.com          (promote)
//         npm run make-admin -- you@example.com --remove (demote to trader)
import { connectDb, closeDb } from '../src/db.js'
import { User } from '../src/models/index.js'

const email = String(process.argv[2] || '').trim().toLowerCase()
const remove = process.argv.includes('--remove')
if (!email.includes('@')) { console.error('Give the email of an account that has already signed up.'); process.exit(1) }
await connectDb()
const u = await User.findOneAndUpdate({ email }, { $set: { role: remove ? 'trader' : 'admin' } }, { new: true })
console.log(u ? `${u.email} is now ${u.role}. Sign out and back in on the site to see admin features.` : `No account with ${email}. Sign up on the site first, then run this again.`)
await closeDb()
