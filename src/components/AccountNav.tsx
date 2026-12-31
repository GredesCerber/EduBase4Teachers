import { NavLink } from 'react-router-dom'
import { useI18n } from '@/i18n/I18nContext'

const tab = ({ isActive }: { isActive: boolean }) =>
  `inline-block px-3 py-2 rounded-md text-sm font-medium border ${
    isActive ? 'bg-primary-100 text-primary-900 border-primary-200' : 'bg-white hover:bg-sky-50'
  }`

export default function AccountNav() {
  const { t } = useI18n()
  return (
    <nav className="mb-6" aria-label={t('pages.accountNav.label')}>
      <ul className="flex gap-2 flex-wrap">
        <li>
          <NavLink to="/account/my" className={tab}>
            {t('nav.my')}
          </NavLink>
        </li>
        <li>
          <NavLink to="/account/saved" className={tab}>
            {t('nav.saved')}
          </NavLink>
        </li>
        <li>
          <NavLink to="/account/settings" className={tab}>
            {t('nav.settings')}
          </NavLink>
        </li>
      </ul>
    </nav>
  )
}
