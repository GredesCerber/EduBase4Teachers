import ComingSoon from '@/components/ComingSoon'
import { useI18n } from '@/i18n/I18nContext'

export default function Notes() {
  const { t } = useI18n()
  return <ComingSoon title={t('pages.notes.title')} description={t('pages.notes.description')} />
}
