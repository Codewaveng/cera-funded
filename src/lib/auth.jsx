import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { get, post } from './api'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const refresh = useCallback(async () => {
    try { setUser((await get('/auth/me')).user) } catch { setUser(null) } finally { setReady(true) }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const login = async (email, password) => { const d = await post('/auth/login', { email, password }); setUser(d.user); return d.user }
  const signup = async (body) => {
    try { const d = await post('/auth/signup', body); setUser(d.user); return d.user } catch (e) {
      // the connection dropped after the server made the account: the retry then says the email exists, but we're signed in
      if (e.retried && /already exists/i.test(e.message)) {
        const me = await get('/auth/me').catch(() => null)
        if (me?.user?.email?.toLowerCase() === String(body.email || '').trim().toLowerCase()) { setUser(me.user); return me.user }
      }
      throw e
    }
  }
  const logout = async () => { await post('/auth/logout').catch(() => {}); setUser(null) }
  return <AuthCtx.Provider value={{ user, ready, login, signup, logout, refresh, setUser }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)

export function RequireAuth({ children }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <div className="grid min-h-screen place-items-center bg-[#F3F5F4]"><span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return children
}

/** Small data hook: const { data, error, loading, reload } = useApi('/accounts', { poll: 5000 }) */
export function useApi(path, { poll } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const load = useCallback(async () => {
    if (!path) return
    try { const data = await get(path); setState({ data, error: null, loading: false }) } catch (error) { setState((s) => ({ ...s, error, loading: false })) }
  }, [path])
  useEffect(() => {
    load()
    if (!poll) return
    const t = setInterval(load, poll)
    return () => clearInterval(t)
  }, [load, poll])
  return { ...state, reload: load }
}
