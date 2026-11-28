import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { AuthProvider } from './lib/auth'
import './index.css'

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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <App />
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  </React.StrictMode>,
)
