import { Link } from 'react-router-dom'
import Cover from '@/components/Cover'
import { usePageTitle } from '@/components/PageHead'
import { SUBJECTS_KZ } from '@/constants/subjects'
import { useI18n } from '@/i18n/I18nContext'

export default function NotFound() {
  const { t } = useI18n()
  usePageTitle(t('pages.notFound.title'))
  return (
    <div className="flex flex-1 flex-col justify-between bg-sun">
      <div className="wrap pt-8 md:pt-12">
        <h1 className="text-4xl font-extrabold tracking-[-0.035em] md:text-6xl">{t('pages.notFound.title')}</h1>
        <p className="mt-4 max-w-xl text-lg">{t('pages.notFound.text')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/" className="btn btn-primary">{t('pages.notFound.home')}</Link>
          <Link to="/materials" className="btn btn-outline">{t('pages.notFound.materials')}</Link>
        </div>
      </div>
      {/* Three books whose grades read 4-0-4 */}
      <div aria-hidden="true" className="relative mt-10 pb-6">
        <div className="absolute inset-x-0 bottom-0 h-16 bg-ink" />
        <div className="wrap relative"><div className="grid max-w-2xl grid-cols-3 gap-4 md:gap-6">
          {([[7, '4'], [26, '0'], [4, '4']] as const).map(([subject, grade]) => <Cover key={subject} subject={SUBJECTS_KZ[subject]} grade={grade} />)}
        </div></div>
      </div>
    </div>
  )
}
