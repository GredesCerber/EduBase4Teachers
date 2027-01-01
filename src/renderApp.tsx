import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthContext'
import { I18nProvider } from '@/i18n/I18nContext'
import './index.css'

/** Mounts the site with everything around it. The address it is served under comes from the build (`base` in vite.config.ts). */
export function renderApp(app: React.ReactNode) {
  const container = document.getElementById('root')
  if (!container) throw new Error('Root element not found')
  createRoot(container).render(
    <React.StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AuthProvider>
          <I18nProvider>{app}</I18nProvider>
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
}
