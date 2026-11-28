// PayKassa crypto payments (SCI), following PayKassa's official PaykassaSCI module (v0.4):
//   POST https://paykassa.app/sci/0.4/index.php, form-encoded, with sci_id + sci_key on every call.
//   sci_create_order_get_data -> { error, message, data: { invoice, wallet, tag, tag_name, is_tag, system, currency } }
//     The buyer sees that wallet address (and tag/memo) on Cera itself and pays from their own wallet; no redirect.
//   PayKassa then POSTs `private_hash` to our process URL; we send it back with sci_confirm_order and only trust
//   the answer PayKassa itself gives (order_id, amount, currency, system, partial, transaction ...).
// USDT only, so the dollar price is exact: naira price / USD_NGN_RATE.
import { config } from '../config.js'
import { paykassaCreds, recordPaykassaResult } from './settings.js'

const URL_SCI = 'https://paykassa.app/sci/0.4/index.php'

// system_id exactly as in PaykassaSCI.php. PayKassa has no USDT on Solana or Aptos.
export const PAYKASSA_COINS = {
  usdt_trc20: { label: 'TRON (TRC20)', network: 'TRON', system: 30, currency: 'USDT', note: 'Lowest fees', explorer: 'https://tronscan.org/#/address/' },
  usdt_bep20: { label: 'BNB Smart Chain (BEP20)', network: 'BNB Smart Chain', system: 31, currency: 'USDT', note: 'Low fees', explorer: 'https://bscscan.com/address/' },
  usdt_ton: { label: 'TON', network: 'TON', system: 33, currency: 'USDT', note: 'Needs the comment', explorer: 'https://tonviewer.com/' },
  usdt_erc20: { label: 'Ethereum (ERC20)', network: 'Ethereum', system: 32, currency: 'USDT', note: 'Higher network fees', explorer: 'https://etherscan.io/address/' },
}

export const paykassaLive = () => { const c = paykassaCreds(); return Boolean(c.sciId && c.sciKey) }
export const usdFor = (naira) => Math.ceil((naira / config.usdNgn) * 100) / 100 // round up to the cent

async function sci(func, params) {
  const c = paykassaCreds() // set in Admin > Payments (or env as a fallback)
  const body = new URLSearchParams({ func, sci_id: c.sciId, sci_key: c.sciKey, test: c.test ? '1' : '0', domain: '', ...params })
  let r
  try { r = await fetch(c.url || URL_SCI, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(20000) }) } catch (e) { throw new Error(`Could not reach PayKassa: ${e.message}`) }
  const d = await r.json().catch(() => null)
  if (!d || typeof d.error === 'undefined') throw new Error(`PayKassa sent an unexpected reply (HTTP ${r.status})`)
  if (d.error) throw new Error(`PayKassa: ${d.message || 'request refused'}`)
  return d.data || {}
}

/** Ask PayKassa for a deposit address for this purchase. Returns what the buyer needs to pay on our page. */
export async function paykassaCreate(purchase, coinKey) {
  const coin = PAYKASSA_COINS[coinKey]
  if (!coin) throw new Error('Unknown payment network')
  let data
  try {
    data = await sci('sci_create_order_get_data', {
      amount: purchase.payAmount.toFixed(2), system: String(coin.system), currency: coin.currency,
      order_id: purchase.reference, comment: `Cera Funded ${purchase.market} challenge ${purchase.reference}`,
    })
    recordPaykassaResult(null)
  } catch (e) { recordPaykassaResult(e.message); throw e }
  if (!data.wallet) throw new Error('PayKassa did not return a wallet address')
  return {
    address: String(data.wallet), tag: data.tag ? String(data.tag) : '', tagName: data.tag_name || (data.is_tag ? 'Memo' : ''),
    invoice: data.invoice ? String(data.invoice) : '', network: coin.network, label: coin.label, currency: coin.currency,
    explorer: coin.explorer, testUrl: data.url || '',
  }
}

/** Confirm a payment notification. PayKassa is asked directly, so a forged POST can't mark anything paid. */
export const paykassaConfirm = (privateHash) => sci('sci_confirm_order', { private_hash: String(privateHash || '') })

/** Admin "Test connection": asks PayKassa for a small address on TRON and reports PayKassa's exact answer. */
export async function paykassaTest() {
  try {
    const d = await sci('sci_create_order_get_data', { amount: '10.00', system: '30', currency: 'USDT', order_id: `CHECK-${Date.now()}`, comment: 'Cera connection check' })
    recordPaykassaResult(null)
    return { ok: Boolean(d.wallet), message: d.wallet ? 'Connected. PayKassa issued a USDT (TRC20) address.' : 'PayKassa answered but gave no address.' }
  } catch (e) {
    recordPaykassaResult(e.message)
    const m = e.message
    const hint = /store not found/i.test(m) ? ' The Merchant ID is wrong or the merchant (store) is not active yet. In PayKassa, open Merchants and copy the ID of the merchant you created, not your account or API ID.'
      : /ip/i.test(m) ? ' Your PayKassa allowed-IP list is blocking this server. Add the IP shown below or clear the list.'
      : /key|password|sign/i.test(m) ? ' The Merchant password does not match this Merchant ID.' : ''
    return { ok: false, message: m + hint }
  }
}
