import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthContext'
import { I18nProvider } from '@/i18n/I18nContext'
import type { Lang } from '@/i18n/lang'

/** Render a page with router, auth and i18n providers in the given UI language. */
export function renderWithProviders(ui: ReactElement, { lang = 'en', route = '/' }: { lang?: Lang; route?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <I18nProvider initialLang={lang}>{ui}</I18nProvider>
      </AuthProvider>
    </MemoryRouter>
  )
}
