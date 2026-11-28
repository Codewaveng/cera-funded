// PayKassa crypto payments (SCI, "Shop Cart Interface"), following PayKassa's official PaykassaSCI module:
//   POST https://paykassa.app/sci/0.4/index.php, form-encoded, with sci_id + sci_key on every call.
//   sci_create_order   -> { error, message, data: { url } }  we send the buyer to data.url
//   PayKassa then POSTs `private_hash` to our process URL; we send it back with sci_confirm_order and only trust
//   the answer PayKassa itself gives (order_id, amount, currency, system, partial, transaction ...).
// Stablecoins only, so the dollar price is exact: naira price / USD_NGN_RATE, no volatile coin pricing.
import { config } from '../config.js'
import { paykassaCreds } from './settings.js'

const URL_SCI = 'https://paykassa.app/sci/0.4/index.php'

// system_id and currency exactly as in PaykassaSCI.php
export const PAYKASSA_COINS = {
  usdt_trc20: { label: 'USDT · TRON (TRC20)', system: 30, currency: 'USDT', note: 'Lowest fees' },
  usdt_bep20: { label: 'USDT · BNB Smart Chain (BEP20)', system: 31, currency: 'USDT' },
  usdt_ton: { label: 'USDT · TON', system: 33, currency: 'USDT' },
  usdt_erc20: { label: 'USDT · Ethereum (ERC20)', system: 32, currency: 'USDT', note: 'Higher network fees' },
  usdc_bep20: { label: 'USDC · BNB Smart Chain (BEP20)', system: 31, currency: 'USDC' },
  usdc_erc20: { label: 'USDC · Ethereum (ERC20)', system: 32, currency: 'USDC' },
}

export const paykassaLive = () => { const c = paykassaCreds(); return Boolean(c.sciId && c.sciKey) }
export const usdFor = (naira) => Math.ceil((naira / config.usdNgn) * 100) / 100 // round up to the cent

async function sci(func, params) {
  const c = paykassaCreds() // set in Admin > Payments (or env as a fallback)
  const body = new URLSearchParams({ func, sci_id: c.sciId, sci_key: c.sciKey, test: c.test ? '1' : '0', domain: '', ...params })
  let r
  try { r = await fetch(c.url || URL_SCI, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body }) } catch (e) { throw new Error(`Could not reach PayKassa: ${e.message}`) }
  const d = await r.json().catch(() => null)
  if (!d || typeof d.error === 'undefined') throw new Error(`PayKassa sent an unexpected reply (HTTP ${r.status})`)
  if (d.error) throw new Error(`PayKassa: ${d.message || 'request refused'}`)
  return d.data || {}
}

/** Create the PayKassa order for a purchase; returns the hosted payment page URL. */
export async function paykassaCreate(purchase, coinKey) {
  const coin = PAYKASSA_COINS[coinKey]
  if (!coin) throw new Error('Unknown payment coin')
  const data = await sci('sci_create_order', {
    amount: purchase.payAmount.toFixed(2), system: String(coin.system), currency: coin.currency,
    order_id: purchase.reference, comment: `Cera Funded ${purchase.market} challenge ${purchase.reference}`,
  })
  if (!data.url) throw new Error('PayKassa did not return a payment link')
  return data.url
}

/** Confirm a payment notification. PayKassa is asked directly, so a forged POST can't mark anything paid. */
export const paykassaConfirm = (privateHash) => sci('sci_confirm_order', { private_hash: String(privateHash || '') })
