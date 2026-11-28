// Diagnose PayKassa: uses the keys saved in Admin > Payments (or env) and asks PayKassa for a deposit address
// on each USDT network, printing PayKassa's exact answer. Never prints the merchant password.
// Usage: npm run paykassa-check
import { connectDb, closeDb } from '../src/db.js'
import { loadSettings, paykassaCreds } from '../src/services/settings.js'

await connectDb()
await loadSettings()
const c = paykassaCreds()
console.log(`merchant id: ${c.sciId || '(none)'} | password saved: ${c.sciKey ? 'yes' : 'NO'} | test mode: ${c.test}`)
if (!c.sciId || !c.sciKey) { console.log('No PayKassa keys saved. Add them in Admin > Payments.'); await closeDb(); process.exit(0) }
const nets = [['TRON TRC20', 30], ['BNB BEP20', 31], ['Ethereum ERC20', 32], ['TON', 33]]
for (const [name, system] of nets) {
  const body = new URLSearchParams({ func: 'sci_create_order_get_data', sci_id: c.sciId, sci_key: c.sciKey, test: c.test ? '1' : '0', domain: '', amount: '10.00', system: String(system), currency: 'USDT', order_id: `CHECK-${Date.now()}-${system}`, comment: 'Cera connection check' })
  try {
    const r = await fetch('https://paykassa.app/sci/0.4/index.php', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body })
    const t = await r.text()
    let d; try { d = JSON.parse(t) } catch { console.log(`${name}: HTTP ${r.status}, not JSON: ${t.slice(0, 200)}`); continue }
    if (d.error) console.log(`${name}: REFUSED -> "${d.message}"`)
    else console.log(`${name}: OK -> fields: ${Object.keys(d.data || {}).join(', ')} | amount=${d.data?.amount ?? '-'} | wallet=${d.data?.wallet ? d.data.wallet.slice(0, 6) + '…' : '-'} | tag=${d.data?.tag || '-'}`)
  } catch (e) { console.log(`${name}: could not reach PayKassa: ${e.message}`) }
}
await closeDb()
