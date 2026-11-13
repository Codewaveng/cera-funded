import mongoose from 'mongoose'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { config } from './config.js'

let memServer = null

export async function connectDb() {
  let uri = config.mongoUri
  if (!uri) {
    if (config.isProd) throw new Error('MONGODB_URI is required in production')
    // Dev convenience: run a real local mongod that persists to server/.data/db
    const { MongoMemoryServer } = await import('mongodb-memory-server')
    const dbPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.data', 'db')
    mkdirSync(dbPath, { recursive: true })
    memServer = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: 27027 } })
    uri = memServer.getUri('cera')
    console.log(`[db] local mongod started at ${uri} (data in server/.data/db)`)
  }
  mongoose.set('strictQuery', true)
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected, the driver will keep retrying'))
  mongoose.connection.on('reconnected', () => console.log('[db] reconnected'))
  mongoose.connection.on('error', (e) => console.warn('[db] error:', e.message))
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, heartbeatFrequencyMS: 10000 })
      break
    } catch (e) {
      const wait = Math.min(30, attempt * 5)
      console.warn(`[db] cannot reach MongoDB (${e.message.split('\n')[0]}). If you use Atlas, check Network Access allows this machine's IP. Retrying in ${wait}s`)
      await new Promise((r) => setTimeout(r, wait * 1000))
    }
  }
  console.log('[db] connected')
}

export async function closeDb() {
  await mongoose.disconnect()
  if (memServer) await memServer.stop({ doCleanup: false })
}
