import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './lib/auth'
import { PlayerProvider } from './lib/player'
import { reloadOnceForBuild } from './lib/update'
import './index.css'

if ('serviceWorker' in navigator) {
  // a worker that was already controlling the page means this is not a first visit
  const hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // only a real takeover by a newer worker, and never more than once per build
    if (hadController) reloadOnceForBuild()
  })
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .catch(() => {
        /* installability is a bonus, never a blocker */
      })
  })
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <PlayerProvider>
          <App />
        </PlayerProvider>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>,
)
