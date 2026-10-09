import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { getRouter } from './router'
import './styles.css'

// After a deploy, an old tab can ask for a file that no longer exists. Reload
// once to pick up the new version (guarded so it can never loop).
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    const last = Number(sessionStorage.getItem('safwah_chunk_reload') ?? 0)
    if (Date.now() - last > 30_000) {
      sessionStorage.setItem('safwah_chunk_reload', String(Date.now()))
      window.location.reload()
    }
  } catch {
    /* storage unavailable — leave the page as is */
  }
})

const router = getRouter()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)