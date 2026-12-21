import { Link, useLocation } from 'react-router-dom'
import { useI18n } from '@/i18n/I18nContext'

const LABEL_KEYS = {
  materials: 'nav.materials',
  notes: 'pages.crumb.notes',
  presentations: 'pages.crumb.presentations',
  programs: 'pages.crumb.programs',
  experience: 'nav.experience',
  forum: 'nav.forum',
  'best-practices': 'nav.best',
  account: 'nav.account',
  my: 'nav.my',
  saved: 'nav.saved',
  settings: 'nav.settings',
  news: 'nav.news',
  about: 'nav.about',
  login: 'pages.crumb.login',
  register: 'nav.register',
} as const

function isLabelSeg(seg: string): seg is keyof typeof LABEL_KEYS {
  return Object.prototype.hasOwnProperty.call(LABEL_KEYS, seg)
}

export default function Breadcrumbs() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  if (pathname === '/') return null
  const segments = pathname.split('/').filter(Boolean)
  const crumbs = segments.map((seg, idx) => {
    const to = '/' + segments.slice(0, idx + 1).join('/')
    const label = isLabelSeg(seg) ? t(LABEL_KEYS[seg]) : decodeURIComponent(seg)
    const isLast = idx === segments.length - 1
    return (
      <li key={to} className="inline-flex items-center gap-2">
        {idx > 0 && <span className="text-slate-400">/</span>}
        {isLast ? (
          <span className="text-slate-700">{label}</span>
        ) : (
          <Link to={to} className="text-primary-700 hover:underline">{label}</Link>
        )}
      </li>
    )
  })

  return (
    <nav aria-label={t('pages.breadcrumbs.label')} className="mb-4">
      <ol className="text-sm flex flex-wrap items-center">
        <li className="inline-flex items-center gap-2">
          <Link to="/" className="text-primary-700 hover:underline">{t('nav.home')}</Link>
        </li>
        {crumbs}
      </ol>
    </nav>
  )
}
