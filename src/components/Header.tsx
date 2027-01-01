import { Link, NavLink, useLocation } from 'react-router-dom'
import { authLinkState } from '@/auth/returnTo'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { useI18n } from '@/i18n/I18nContext'
import { LANGS, LANG_LABELS } from '@/i18n/lang'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `py-2 font-medium whitespace-nowrap border-b-[3px] ${isActive ? 'border-ink' : 'border-transparent hover:border-ink/35'}`

/** EN | RU | KZ switch; the choice is saved in localStorage by the I18nProvider. */
export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="group" aria-label={t('nav.language')} className="flex shrink-0 items-center text-sm">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`min-h-11 px-1 min-[360px]:px-1.5 sm:px-2 ${lang === l ? 'font-bold underline decoration-[3px] underline-offset-[6px]' : 'hover:underline underline-offset-[6px]'}`}
        >
          {LANG_LABELS[l]}
        </button>
      ))}
    </div>
  )
}

export default function Header() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement | null>(null)

  useEffect(() => setOpen(false), [location])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      menuButton.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const pages = [
    ['/materials', t('nav.materials')],
    ['/experience/forum', t('nav.forum')],
    ['/news', t('nav.news')],
    ['/about', t('nav.about')],
    ...(user?.is_admin ? [['/admin/materials', t('nav.admin')]] : []),
  ]
  const auth = authLinkState(location)
  const mobileLink = 'block border-b-2 border-ink/15 py-3.5 text-xl font-semibold'

  return (
    <header className="sticky top-0 z-20 bg-sun">
      <div className="wrap flex h-16 items-center gap-x-2 sm:gap-x-4 xl:h-[76px] xl:gap-x-7">
        <Link to="/" className="mr-auto text-lg font-extrabold tracking-[-0.03em] min-[360px]:text-xl">EduBase4Teachers</Link>

        <nav aria-label={t('nav.main')} className="hidden items-center gap-7 xl:flex">
          {pages.map(([to, label]) => <NavLink key={to} to={to} className={navLinkClass}>{label}</NavLink>)}
        </nav>
        <LanguageSwitch />
        <div className="hidden min-w-0 items-center gap-6 xl:flex">
          {user ? (
            <>
              {/* The name gives way first: a long one must not push "Log out" off the screen */}
              <NavLink to="/account/my" className={(s) => `${navLinkClass(s)} max-w-44 truncate`} title={`${t('nav.account')}: ${user.name}`}>{user.name}</NavLink>
              <button type="button" onClick={logout} className={navLinkClass({ isActive: false })}>{t('nav.logout')}</button>
            </>
          ) : (
            <>
              <NavLink to="/login" state={auth} className={navLinkClass}>{t('nav.login')}</NavLink>
              <NavLink to="/register" state={auth} className={navLinkClass}>{t('nav.register')}</NavLink>
            </>
          )}
          <Link to="/account/my" className="btn btn-primary shrink-0">{t('account.add.title')}</Link>
        </div>

        <button
          ref={menuButton}
          type="button"
          className="-mr-2.5 flex size-11 items-center justify-center rounded-full xl:hidden"
          aria-label={open ? t('nav.menuClose') : t('nav.menuOpen')}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <svg className="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M5 5l14 14M19 5 5 19" /> : <path d="M3 7h18M3 12h18M3 17h18" />}
          </svg>
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label={t('nav.main')} className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto bg-sun shadow-[0_24px_40px_rgb(23_21_15/0.25)] xl:hidden">
          <div className="wrap pb-6">
            {pages.map(([to, label]) => <NavLink key={to} to={to} className={mobileLink}>{label}</NavLink>)}
            {user ? (
              <>
                <p className="mt-5 break-words text-sm">{user.name}</p>
                <NavLink to="/account/my" className={mobileLink}>{t('nav.my')}</NavLink>
                <NavLink to="/account/saved" className={mobileLink}>{t('nav.saved')}</NavLink>
                <NavLink to="/account/settings" className={mobileLink}>{t('nav.settings')}</NavLink>
                <button type="button" onClick={() => { logout(); setOpen(false) }} className="btn btn-primary mt-5 w-full">{t('nav.logout')}</button>
              </>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Link to="/login" state={auth} className="btn btn-primary">{t('nav.login')}</Link>
                <Link to="/register" state={auth} className="btn btn-outline">{t('nav.register')}</Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
