import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '@/api/axios'
import { useAuth } from '@/auth/AuthContext'
import { pageAfterAuth } from '@/auth/returnTo'
import { useI18n } from '@/i18n/I18nContext'
import * as texts from '@/i18n/dict/demo'
import { DEMO_TEACHER, ONE_CLICK_LOGIN, SAMPLE_PASSWORD } from './data'
import { DEMO_UNSAVED_EVENT } from './store'

/** Above every page of the demo: says what it is, signs in with one click, puts everything back. */
export default function DemoBar({ onReset }: { onReset: () => void }) {
  const { user, loading, login, setUser } = useAuth()
  const { lang } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const shownIn = useRef(lang)
  const t = texts[lang]

  // The made-up teachers have a name in each language
  useEffect(() => {
    if (shownIn.current === lang) return
    shownIn.current = lang
    if (!user) return
    let stale = false
    api.get('/auth/me').then((res) => !stale && setUser(res.data.user), () => {})
    return () => {
      stale = true
    }
  }, [lang, user, setUser])

  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => {
    const onUnsaved = () => setUnsaved(true)
    window.addEventListener(DEMO_UNSAVED_EVENT, onUnsaved)
    return () => window.removeEventListener(DEMO_UNSAVED_EVENT, onUnsaved)
  }, [])

  // The sign-in page has nothing more to do then. It can also open after the click: its code may still be loading
  const clicked = useRef(false)
  useEffect(() => {
    if (!user || !clicked.current || !/^\/(login|register)\/*$/i.test(location.pathname)) return
    clicked.current = false
    navigate(pageAfterAuth(location), { replace: true })
  }, [user, location, navigate])

  const signIn = async () => {
    setBusy(true)
    clicked.current = true
    try {
      await login(ONE_CLICK_LOGIN, SAMPLE_PASSWORD)
    } finally {
      setBusy(false)
    }
  }

  const button = 'min-h-11 font-semibold underline decoration-2 underline-offset-4 hover:decoration-4'
  return (
    <aside aria-label={t['demo.label']} className="bg-ink text-white [&_:focus-visible]:outline-sun [&_:focus-visible]:shadow-none">
      <div className="wrap flex flex-wrap items-center gap-x-6 py-1.5 text-sm">
        <p className="py-1.5 lg:mr-auto">{t['demo.note']}{' '}<span role="status" className="text-sun">{unsaved && t['demo.unsaved']}</span></p>
        {!user && !loading && (
          <button type="button" className={`${button} text-sun`} disabled={busy} onClick={signIn}>
            {t['demo.signIn'].replace('{name}', DEMO_TEACHER.name[lang])}
          </button>
        )}
        <button type="button" className={button} onClick={onReset}>{t['demo.reset']}</button>
      </div>
    </aside>
  )
}
