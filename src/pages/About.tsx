import { useI18n } from '@/i18n/I18nContext'

export default function About() {
  const { t } = useI18n()
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold mb-2">{t('pages.about.title')}</h1>
        <p className="text-slate-700">{t('pages.about.intro')}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t('pages.about.findTitle')}</h2>
        <ul className="list-disc ml-6 space-y-1 text-slate-700">
          <li>{t('pages.about.find1')}</li>
          <li>{t('pages.about.find2')}</li>
          <li>{t('pages.about.find3')}</li>
          <li>{t('pages.about.find4')}</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t('pages.about.forTitle')}</h2>
        <ul className="list-disc ml-6 space-y-1 text-slate-700">
          <li>{t('pages.about.for1')}</li>
          <li>{t('pages.about.for2')}</li>
          <li>{t('pages.about.for3')}</li>
          <li>{t('pages.about.for4')}</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t('pages.about.missionTitle')}</h2>
        <p className="text-slate-700">{t('pages.about.mission')}</p>
      </section>
    </div>
  )
}
