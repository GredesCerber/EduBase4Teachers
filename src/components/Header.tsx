import { Link, NavLink, useLocation } from 'react-router-dom'
import { authLinkState } from '@/auth/returnTo'
import { useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { useI18n } from '@/i18n/I18nContext'
import { LANGS } from '@/i18n/lang'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap leading-tight ${
    isActive ? 'bg-primary-100 text-primary-900' : 'text-slate-700 hover:bg-sky-100'
  }`

/** EN | RU toggle; the choice is saved in localStorage by the I18nProvider. */
export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="group" aria-label={t('nav.language')} className="shrink-0 flex items-center rounded-md border border-slate-200 overflow-hidden text-xs font-semibold">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-3 py-2.5 xl:px-2 xl:py-1 ${lang === l ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-sky-100'}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

export default function Header() {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  const isExperienceActive = location.pathname.startsWith('/experience')
  const isAccountActive = location.pathname.startsWith('/account')
  const [open, setOpen] = useState(false)
  return (
    <header className="fixed top-0 inset-x-0 z-20 bg-white border-b shadow-sm">
      <div className="container flex items-center justify-between h-16">
        <Link to="/" className="font-bold text-primary-700 text-lg">
          EduBase4Teachers
        </Link>
        <div className="xl:hidden flex items-center gap-1">
        <LanguageSwitch />
        <button
          className="xl:hidden px-3 py-2 rounded hover:bg-sky-100"
          aria-label={t('nav.menuOpen')}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          ☰
        </button>
        </div>
  <nav className="hidden xl:flex gap-2 items-center min-w-0">
          <NavLink to="/" className={navLinkClass}>{t('nav.home')}</NavLink>
          <NavLink to="/materials" className={navLinkClass}>
            {t('nav.materials')}
          </NavLink>
          {user?.is_admin ? (
            <NavLink to="/admin/materials" className={navLinkClass}>
              {t('nav.admin')}
            </NavLink>
          ) : null}
          <div className="relative group">
            <Link to="/experience/forum" className={navLinkClass({ isActive: isExperienceActive })}>
              {t('nav.experience')}
            </Link>
            <div className="absolute left-0 top-full z-20 w-64 bg-white border rounded-md shadow-md p-2 flex flex-col
                            opacity-0 invisible translate-y-1 pointer-events-none transition
                            group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:pointer-events-auto">
              <NavLink to="/experience/forum" className={navLinkClass}>
                {t('nav.forum')}
              </NavLink>
              <NavLink to="/experience/best-practices" className={navLinkClass}>
                {t('nav.best')}
              </NavLink>
            </div>
          </div>
          {user && (
            <div className="relative group">
              <Link to="/account/my" className={navLinkClass({ isActive: isAccountActive })}>
                {t('nav.account')}
              </Link>
              <div className="absolute left-0 top-full z-20 w-64 bg-white border rounded-md shadow-md p-2 flex flex-col
                              opacity-0 invisible translate-y-1 pointer-events-none transition
                              group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:pointer-events-auto">
                <NavLink to="/account/my" className={navLinkClass}>
                  {t('nav.my')}
                </NavLink>
                <NavLink to="/account/saved" className={navLinkClass}>
                  {t('nav.saved')}
                </NavLink>
                <NavLink to="/account/settings" className={navLinkClass}>
                  {t('nav.settings')}
                </NavLink>
                {user.is_admin ? (
                  <NavLink to="/admin/materials" className={navLinkClass}>
                    {t('nav.adminMaterials')}
                  </NavLink>
                ) : null}
              </div>
            </div>
          )}
          <NavLink to="/news" className={navLinkClass}>
            {t('nav.news')}
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            {t('nav.about')}
          </NavLink>
          <LanguageSwitch />
          <div className="ml-3 pl-3 border-l min-w-0">
            {!user ? (
              <div className="flex gap-1">
                <NavLink to="/login" state={authLinkState(location)} className={navLinkClass}>{t('nav.login')}</NavLink>
                <NavLink to="/register" state={authLinkState(location)} className={navLinkClass}>{t('nav.register')}</NavLink>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {/* The name gives way first: a long one must not push "Log out" off the screen */}
                <span className="text-sm text-slate-700 truncate" title={user.name}>{user.name}</span>
                {user.is_admin ? (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium bg-primary-100 text-primary-800 border border-primary-200"
                    title={t('nav.adminBadgeTitle')}
                  >
                    {t('nav.adminBadge')}
                  </span>
                ) : null}
                <button
                  onClick={logout}
                  className="btn btn-primary shrink-0 whitespace-nowrap"
                >
                  {t('nav.logout')}
                </button>
              </div>
            )}
          </div>
        </nav>
        {open && (
          <div className="xl:hidden absolute left-0 right-0 top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto bg-white border-b shadow-sm">
            <div className="container py-2 flex flex-col gap-1 [&>a]:py-3">
              <NavLink to="/" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.home')}</NavLink>
              <NavLink to="/materials" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.materials')}</NavLink>
              <NavLink to="/experience/forum" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.experience')}</NavLink>
              <NavLink to="/news" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.news')}</NavLink>
              <NavLink to="/about" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.about')}</NavLink>
              {!user ? (
                <>
                  <NavLink to="/login" state={authLinkState(location)} className={navLinkClass} onClick={() => setOpen(false)}>{t('nav.login')}</NavLink>
                  <NavLink to="/register" state={authLinkState(location)} className={navLinkClass} onClick={() => setOpen(false)}>{t('nav.register')}</NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/account/my" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.my')}</NavLink>
                  <NavLink to="/account/saved" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.saved')}</NavLink>
                  <NavLink to="/account/settings" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.settings')}</NavLink>
                  {user.is_admin ? (
                    <NavLink to="/admin/materials" className={`${navLinkClass({ isActive: false })} whitespace-nowrap`} onClick={() => setOpen(false)}>{t('nav.adminMaterials')}</NavLink>
                  ) : null}
                  <button
                    onClick={() => { logout(); setOpen(false) }}
                    className="btn btn-outline mt-3 mb-1 min-h-11"
                  >
                    {t('nav.logout')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
