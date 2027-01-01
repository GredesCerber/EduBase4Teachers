import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useI18n } from '@/i18n/I18nContext'

export default function MainLayout() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const navigation = useRef(navigationType)
  navigation.current = navigationType

  // A new page starts at its top; "Back" keeps the place where the reader was, and so does a filter, which changes only the query
  useEffect(() => {
    if (navigation.current !== 'POP') window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#content" className="btn btn-primary fixed left-4 top-3 z-50 -translate-y-20 focus:translate-y-0">{t('nav.skip')}</a>
      <Header />
      {/* Pages set their own width: each starts with a full-width yellow top (PageHead) */}
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none focus-visible:shadow-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
