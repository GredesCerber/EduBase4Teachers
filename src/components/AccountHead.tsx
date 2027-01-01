import { NavLink } from 'react-router-dom'
import PageHead from '@/components/PageHead'
import { useI18n } from '@/i18n/I18nContext'

const tab = ({ isActive }: { isActive: boolean }) => `chip ${isActive ? 'bg-ink text-white' : 'border-ink hover:bg-white'}`

/** Top of the account pages with the links between them. */
export default function AccountHead() {
  const { t } = useI18n()
  return (
    <PageHead title={t('account.title')}>
      <nav aria-label={t('pages.accountNav.label')}>
        <ul className="scroll-row">
          <li><NavLink to="/account/my" className={tab}>{t('nav.my')}</NavLink></li>
          <li><NavLink to="/account/saved" className={tab}>{t('nav.saved')}</NavLink></li>
          <li><NavLink to="/account/settings" className={tab}>{t('nav.settings')}</NavLink></li>
        </ul>
      </nav>
    </PageHead>
  )
}
