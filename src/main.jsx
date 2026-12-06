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

// Sizes, prices and plan details the admin set in Admin > Plans.
//  1. The last catalogue this browser saw is applied at once (so repeat visitors never see the old defaults).
//  2. The live one is fetched; the page waits up to 6 s for it before drawing.
//  3. If it arrives later (slow server wake-up), it is applied and the page redraws with it.
const CAT_KEY = 'cera-catalog'
let applied = ''
function applyJson(json) {
  if (!json || json === applied) return false
  try { applyCatalog(JSON.parse(json)); applied = json; return true } catch { return false }
}
try { applyJson(localStorage.getItem(CAT_KEY)) } catch { /* storage blocked */ }

async function fetchCatalog() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch('/api/plans/catalog', { cache: 'no-store', signal: AbortSignal.timeout(20000) })
      if (r.ok) { const json = JSON.stringify(await r.json()); try { localStorage.setItem(CAT_KEY, json) } catch { /* ignore */ } return json }
    } catch { /* retry */ }
    await new Promise((ok) => setTimeout(ok, 1500))
  }
  return null
}

let redraw = null
function Root() {
  const [version, setVersion] = React.useState(0)
  React.useEffect(() => { redraw = () => setVersion((v) => v + 1); return () => { redraw = null } }, [])
  return <App key={version} />
}

const live = fetchCatalog()
live.then((json) => { if (applyJson(json) && redraw) redraw() })
Promise.race([live, new Promise((ok) => setTimeout(ok, 6000))]).finally(() => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <Root />
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  </React.StrictMode>,
))
