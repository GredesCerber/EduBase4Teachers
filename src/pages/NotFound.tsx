import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n/I18nContext'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <div className="max-w-xl mx-auto text-center space-y-4">
      <h1 className="text-3xl font-extrabold text-primary-700">{t('pages.notFound.title')}</h1>
      <p className="text-slate-700">{t('pages.notFound.text')}</p>
      <div className="flex items-center justify-center gap-3">
        <Link to="/" className="btn btn-primary">{t('pages.notFound.home')}</Link>
        <Link to="/materials" className="btn btn-outline">{t('pages.notFound.materials')}</Link>
      </div>
    </div>
  )
}
