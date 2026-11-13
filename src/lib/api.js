// Thin fetch wrapper for the Cera API. Cookies carry the session (httpOnly), so no token handling here.
export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details }
}

export async function api(path, { method = 'GET', body } = {}) {
  let r
  try {
    r = await fetch(`/api${path}`, { method, credentials: 'include', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError(0, 'Cannot reach the Cera server. Is it running?')
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new ApiError(r.status, data.error || `Request failed (${r.status})`, data.details)
  return data
}

export const get = (p) => api(p)
export const post = (p, body) => api(p, { method: 'POST', body: body || {} })
export const patch = (p, body) => api(p, { method: 'PATCH', body })
export const put = (p, body) => api(p, { method: 'PUT', body })

// multipart upload (KYC documents)
export async function upload(path, formData) {
  let r
  try { r = await fetch(`/api${path}`, { method: 'POST', credentials: 'include', body: formData }) } catch { throw new ApiError(0, 'Cannot reach the Cera server.') }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new ApiError(r.status, data.error || `Upload failed (${r.status})`, data.details)
  return data
}
export const del = (p) => api(p, { method: 'DELETE' })
