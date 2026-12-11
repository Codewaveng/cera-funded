import 'dotenv/config'

// Render sets RENDER=true and RENDER_EXTERNAL_URL on every service, so a deploy there is production
// and knows its public URL even if NODE_ENV or CLIENT_ORIGIN were copied over from a local .env.
const onRender = Boolean(process.env.RENDER)
const env = process.env.NODE_ENV || (onRender ? 'production' : 'development')
const isLocal = (u) => !u || /localhost|127\.0\.0\.1/.test(u)
// The public site is cera.ng. Never fall back to the Render address (cera-funded.onrender.com): referral links,
// payment return pages and emails built from it would send people to the onrender URL.
const SITE = 'https://cera.ng'
const isRenderUrl = (u) => /\.onrender\.com/i.test(u || '')
const fromEnv = [process.env.SITE_URL, process.env.CLIENT_ORIGIN].find((u) => u && !isLocal(u) && !isRenderUrl(u))
const publicUrl = (fromEnv || (onRender ? SITE : process.env.CLIENT_ORIGIN || 'http://localhost:5180')).replace(/\/$/, '')
const isProd = env === 'production'

function required(name, devFallback) {
  const v = process.env[name]
  if (v) return v
  if (isProd) throw new Error(`Missing required env var ${name}`)
  return devFallback
}

export { isRenderUrl }
export const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 8080,
  clientOrigin: publicUrl,
  // browsers may call the API from any of these (www redirects to cera.ng; the Render URL still works directly)
  allowedOrigins: [...new Set([publicUrl, SITE, 'https://www.cera.ng', process.env.RENDER_EXTERNAL_URL].filter(Boolean))],
  // Only one instance should hand out MT5 demos and sync them: the one that can reach the MT5 bridge.
  // Off on Render by default (the bridge runs on the Windows PC/VPS); FOREX_WORKER=true turns it on.
  forexWorker: process.env.FOREX_WORKER ? process.env.FOREX_WORKER === 'true' : !onRender,
  // Free checkout and PayKassa keys are normally set in Admin > Payments (services/settings.js).
  // These environment variables are only a fallback. FREE_CHECKOUT=true/false is also read there.
  // PayKassa crypto checkout (merchant "SCI"): Merchant ID and Merchant password from paykassa.pro > Merchants.
  paykassa: {
    sciId: process.env.PAYKASSA_SCI_ID || '',
    sciKey: process.env.PAYKASSA_SCI_KEY || '',
    test: process.env.PAYKASSA_TEST === 'true',
    url: process.env.PAYKASSA_SCI_URL || '', // override only for local testing
  },
  mongoUri: process.env.MONGODB_URI || '', // empty in dev = start a local mongod automatically
  jwtSecret: required('JWT_SECRET', 'dev-only-secret-change-me'),
  // Account balances are naira; crypto contracts are priced in USD.
  usdNgn: Number(process.env.USD_NGN_RATE) || 1550,
  hyperliquid: {
    http: process.env.HL_HTTP_URL || 'https://api.hyperliquid.xyz/info',
    ws: process.env.HL_WS_URL || 'wss://api.hyperliquid.xyz/ws',
  },
  metaapi: {
    token: process.env.METAAPI_TOKEN || '',
    region: process.env.METAAPI_REGION || 'new-york',
    // Optional: MetaApi provisioning profile for Exness demo servers. When set we try to auto-create demos.
    exnessProfileId: process.env.METAAPI_EXNESS_PROFILE_ID || '',
    exnessDemoServer: process.env.EXNESS_DEMO_SERVER || 'Exness-MT5Trial',
  },
  // Free MT5 tracking: our own Python bridge (bridge/mt5_bridge.py) on the Windows box running MT5.
  // When MT5_BRIDGE_URL is set it is used instead of MetaApi.
  mt5Bridge: {
    // a localhost bridge only exists on the Windows PC; on Render it would point at nothing, so it is ignored there
    url: onRender && isLocal(process.env.MT5_BRIDGE_URL) ? '' : (process.env.MT5_BRIDGE_URL || '').replace(/\/$/, ''),
    key: process.env.MT5_BRIDGE_KEY || '',
  },
  paystack: {
    secret: process.env.PAYSTACK_SECRET_KEY || '',
    callbackUrl: (!isLocal(process.env.PAYSTACK_CALLBACK_URL) && !isRenderUrl(process.env.PAYSTACK_CALLBACK_URL) && process.env.PAYSTACK_CALLBACK_URL) || `${publicUrl}/dashboard/new-challenge?paid=1`,
  },
  admins: (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
}
