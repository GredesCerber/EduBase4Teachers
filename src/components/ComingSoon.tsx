import Section from '@/components/Section'
import { useI18n } from '@/i18n/I18nContext'

type Props = {
  title: string
  description: string
}

/** Placeholder for sections that are planned but not built yet. */
export default function ComingSoon({ title, description }: Props) {
  const { t } = useI18n()
  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-bold">{title}</h1>
      <Section>
        <div className="py-8 text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-sky-100 text-sky-800">{t('pages.comingSoon.badge')}</span>
          <h2 className="mt-3 text-lg font-semibold">{t('pages.comingSoon.title')}</h2>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      </Section>
    </div>
  )
}
