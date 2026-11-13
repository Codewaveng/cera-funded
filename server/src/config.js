import 'dotenv/config'

const env = process.env.NODE_ENV || 'development'
const isProd = env === 'production'

function required(name, devFallback) {
  const v = process.env[name]
  if (v) return v
  if (isProd) throw new Error(`Missing required env var ${name}`)
  return devFallback
}

export const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 8080,
  // Render sets RENDER_EXTERNAL_URL automatically, e.g. https://cera-funded.onrender.com
  clientOrigin: process.env.CLIENT_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5180',
  // Only one instance should hand out MT5 demos and sync them: the one that can reach the MT5 bridge.
  forexWorker: process.env.FOREX_WORKER !== 'false',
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
    url: (process.env.MT5_BRIDGE_URL || '').replace(/\/$/, ''),
    key: process.env.MT5_BRIDGE_KEY || '',
  },
  paystack: {
    secret: process.env.PAYSTACK_SECRET_KEY || '',
    callbackUrl: process.env.PAYSTACK_CALLBACK_URL || `${process.env.CLIENT_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5180'}/dashboard/new-challenge?paid=1`,
  },
  admins: (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
}
