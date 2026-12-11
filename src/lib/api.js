// Thin fetch wrapper for the Cera API. Cookies carry the session (httpOnly), so no token handling here.
export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details }
}

// Calls that are safe to send twice. A dropped connection (phone data, the server waking up) is retried twice
// before the user sees an error. Sign-up is safe too: a repeat finds the account the first try made (see auth.jsx).
const RETRY = /^\/auth\/(login|signup|me)$/
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
export const OFFLINE = 'We could not connect to Cera. Check your internet connection and try again.'

export async function api(path, { method = 'GET', body } = {}) {
  let r, attempt = 0
  const tries = method === 'GET' || RETRY.test(path) ? 3 : 1
  for (let i = 0; i < tries; i++) {
    attempt = i
    try {
      r = await fetch(`/api${path}`, { method, credentials: 'include', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      break
    } catch {
      if (i === tries - 1) throw new ApiError(0, OFFLINE)
      await wait(i ? 4000 : 1500)
    }
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const e = new ApiError(r.status, data.error || (r.status >= 500 ? 'Cera is busy right now. Please try again in a moment.' : `Request failed (${r.status})`), data.details)
    e.retried = attempt > 0 // an earlier try may have reached the server before the connection dropped
    throw e
  }
  return data
}

export const get = (p) => api(p)
export const post = (p, body) => api(p, { method: 'POST', body: body || {} })
export const patch = (p, body) => api(p, { method: 'PATCH', body })
export const put = (p, body) => api(p, { method: 'PUT', body })

// multipart upload (KYC documents)
export async function upload(path, formData) {
  let r
  try { r = await fetch(`/api${path}`, { method: 'POST', credentials: 'include', body: formData }) } catch { throw new ApiError(0, OFFLINE) }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new ApiError(r.status, data.error || `Upload failed (${r.status})`, data.details)
  return data
}
export const del = (p) => api(p, { method: 'DELETE' })
