import ComingSoon from '@/components/ComingSoon'
import { useI18n } from '@/i18n/I18nContext'

export default function Presentations() {
  const { t } = useI18n()
  return <ComingSoon title={t('pages.presentations.title')} description={t('pages.presentations.description')} />
}
