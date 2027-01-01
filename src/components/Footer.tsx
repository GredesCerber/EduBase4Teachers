import { Link } from 'react-router-dom'
import { REPO_URL } from '@/constants/links'
import { useI18n } from '@/i18n/I18nContext'

export default function Footer() {
  const { t } = useI18n()
  const link = 'inline-block py-2 underline-offset-4 hover:underline'
  return (
    <footer className="bg-ink text-white [&_:focus-visible]:outline-sun [&_:focus-visible]:shadow-none">
      <div className="wrap flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
        <p>EduBase4Teachers, {t('pages.footer.about')}</p>
        <ul className="flex flex-wrap gap-x-6">
          <li><Link to="/about" className={link}>{t('nav.about')}</Link></li>
          <li><a href={REPO_URL} className={link}>{t('pages.footer.code')}</a></li>
          <li><a href={`${REPO_URL}/issues`} className={link}>{t('pages.footer.issues')}</a></li>
        </ul>
      </div>
    </footer>
  )
}
