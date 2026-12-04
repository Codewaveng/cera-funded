import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { AuthProvider } from './lib/auth'
import './index.css'
import { applyCatalog } from './data/plans'

// After a new deploy, a tab still open on the old build can't load its old script chunks.
// Reload once to pick up the new build instead of showing a broken page.
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  try {
    const last = Number(sessionStorage.getItem('cera-reload') || 0)
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem('cera-reload', String(Date.now()))
  } catch { /* storage blocked: reload anyway */ }
  window.location.reload()
})

// Sizes, prices and plan details the admin set in Admin > Plans. Loaded before the first draw (2.5 s at most;
// the built-in defaults are used if the server is slow or down).
async function loadCatalog() {
  try {
    const r = await fetch('/api/plans/catalog', { signal: AbortSignal.timeout(2500) })
    if (r.ok) applyCatalog(await r.json())
  } catch { /* keep the defaults */ }
}

loadCatalog().finally(() => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <App />
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  </React.StrictMode>,
))
