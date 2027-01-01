import { Link } from 'react-router-dom'
import PageHead from '@/components/PageHead'
import { REPO_URL } from '@/constants/links'
import { useI18n } from '@/i18n/I18nContext'

export default function About() {
  const { t } = useI18n()
  const can = [
    { title: t('pages.about.find'), text: t('pages.about.findText'), to: '/materials', link: t('pages.home.toMaterials') },
    { title: t('pages.about.share'), text: t('pages.about.shareText'), to: '/account/my', link: t('account.add.title') },
    { title: t('pages.about.discuss'), text: t('pages.about.discussText'), to: '/experience/forum', link: t('pages.home.toForum') },
  ]
  return (
    <>
      <PageHead title={t('pages.about.title')} text={t('pages.about.intro')} />
      <div className="wrap space-y-12 py-8 md:space-y-16 md:py-12">
        <ul className="grid gap-5 md:grid-cols-3">
          {can.map((c) => (
            <li key={c.to} className="panel flex flex-col items-start">
              <h2 className="text-2xl">{c.title}</h2>
              <p className="mt-3 mb-5">{c.text}</p>
              <Link to={c.to} className="link mt-auto py-2 font-semibold">{c.link}</Link>
            </li>
          ))}
        </ul>
        <div className="grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="text-3xl">{t('pages.about.forTitle')}</h2>
            <p className="mt-4 max-w-prose text-lg">{t('pages.about.for')}</p>
          </section>
          <section>
            <h2 className="text-3xl">{t('pages.about.madeTitle')}</h2>
            <p className="mt-4 max-w-prose text-lg">{t('pages.about.made')}</p>
            <a href={REPO_URL} className="btn btn-primary mt-5">{t('pages.footer.code')}</a>
          </section>
        </div>
      </div>
    </>
  )
}
