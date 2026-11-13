// AES-256-GCM for secrets we must hand back to the owner (e.g. MT5 trading password).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { config } from '../config.js'

const key = () => createHash('sha256').update(process.env.SECRETS_KEY || config.jwtSecret).digest()

export function seal(text) {
  if (!text) return null
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key(), iv)
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()])
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.')
}

export function open(sealed) {
  if (!sealed) return null
  const [iv, tag, enc] = sealed.split('.').map((s) => Buffer.from(s, 'base64'))
  const d = createDecipheriv('aes-256-gcm', key(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8')
}
