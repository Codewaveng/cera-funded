import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { WebSocketServer } from 'ws'
import { config } from './config.js'
import { connectDb, closeDb } from './db.js'
import { HttpError } from './lib/http.js'
import publicRoutes from './routes/public.js'
import authRoutes from './routes/auth.js'
import traderRoutes from './routes/trader.js'
import adminRoutes from './routes/admin.js'
import managerRoutes from './routes/manager.js'
import { publicExtra, traderExtra } from './routes/extra.js'
import { startFeed, feed, mids, source } from './services/hyperliquid.js'
import { startCryptoEngine } from './services/crypto.js'
import { startForexSync, startAssignLoop } from './services/forex.js'
import { loadSettings, startSettingsRefresh } from './services/settings.js'
import { startBankTransferSweep } from './services/alatpay.js'
import { ensureDefaultPromo } from './services/promos.js'
import { startMailQueue } from './services/mailer.js'
import { User } from './models/index.js'

const app = express()
app.set('trust proxy', 1)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://api.fontshare.com', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://cdn.fontshare.com', 'https://api.fontshare.com', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      frameSrc: ["'self'"],
      workerSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}))
app.use(cors({ origin: config.allowedOrigins, credentials: true }))
// Anyone who lands on the Render address (cera-funded.onrender.com) is sent to cera.ng. Only page visits:
// /api stays reachable there so payment webhooks already pointed at it keep working.
app.use((req, res, next) => {
  if (config.isProd && /\.onrender\.com$/i.test(req.hostname || '') && !req.path.startsWith('/api') && (req.method === 'GET' || req.method === 'HEAD')) {
    return res.redirect(301, config.clientOrigin + req.originalUrl)
  }
  next()
})
app.use(cookieParser())
app.use('/api', publicRoutes) // before json(): the Paystack webhook needs the raw body
app.use(express.json({ limit: '200kb' }))
app.use('/api', publicExtra)
app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/manager', managerRoutes)
app.use('/api', traderExtra)
app.use('/api', traderRoutes)
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }))

// Production: serve the built site (npm run build -> dist) from the same origin as the API
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist')
if (existsSync(join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (/[\\/]assets[\\/]/.test(p)) res.setHeader('cache-control', 'public, max-age=31536000, immutable') } }))
  // A script or file that is not there gets a real 404, never the HTML page: after a deploy, an open tab asking
  // for an old /assets/*.js chunk would otherwise get index.html ("text/html is not a valid JavaScript MIME type").
  app.get(/\.[a-z0-9]{1,8}$/i, (req, res) => res.status(404).type('text/plain').send('Not found'))
  // the page itself is never cached, so every visit loads the current build
  app.get('*', (req, res) => { res.setHeader('cache-control', 'no-cache, no-store, must-revalidate'); res.sendFile(join(dist, 'index.html')) })
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err instanceof HttpError ? err.status : err.name === 'CastError' ? 400 : 500
  if (status >= 500) console.error(err)
  res.status(status).json({ error: status >= 500 && config.isProd ? 'Something went wrong' : err.message, details: err.details })
})

const server = createServer(app)

// Live prices to the browser: { type: 'mids', source, mids: { BTC: 91234.5, ... } } every second
const wss = new WebSocketServer({ server, path: '/ws' })
let lastPush = 0
feed.on('mids', () => {
  const now = Date.now()
  if (now - lastPush < 1000 || !wss.clients.size) return
  lastPush = now
  const msg = JSON.stringify({ type: 'mids', source, mids: Object.fromEntries(mids) })
  for (const c of wss.clients) if (c.readyState === 1) c.send(msg)
})

async function main() {
  await connectDb()
  await loadSettings() // payment settings from Admin > Payments, then kept fresh
  startSettingsRefresh()
  await ensureDefaultPromo()
  // accounts made before email verification existed count as verified
  await User.updateMany({ emailVerified: { $exists: false } }, { $set: { emailVerified: true } }).catch(() => {})
  await startFeed()
  // the PC forex worker (FOREX_WORKER=true) leaves crypto to the Render server, so it is never run twice
  if (process.env.FOREX_WORKER !== 'true') { startCryptoEngine(); startBankTransferSweep(); startMailQueue() }
  else console.log('[crypto] engine off on the forex worker (runs on the web server)')
  if (config.forexWorker) startForexSync().catch((e) => console.error('[forex] could not start', e.message))
  else { startAssignLoop(); console.log('[forex] MT5 tracking off on this instance (FOREX_WORKER=false); the PC worker tracks trades') }
  server.listen(config.port, () => console.log(`[api] listening on http://localhost:${config.port}`))
}

// A dropped database or network connection must never take the whole API down.
process.on('unhandledRejection', (e) => console.error('[api] unhandled rejection:', e?.message || e))
process.on('uncaughtException', (e) => {
  console.error('[api] uncaught exception:', e?.message || e)
  if (!/ECONNRESET|timed out|Mongo|Pool|socket/i.test(String(e?.message || e?.name || ''))) process.exit(1)
})

const shutdown = async () => { server.close(); await closeDb(); process.exit(0) }
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

main().catch((e) => { console.error(e); process.exit(1) })
