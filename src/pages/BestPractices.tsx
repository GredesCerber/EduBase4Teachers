import ComingSoon from '@/components/ComingSoon'
import { useI18n } from '@/i18n/I18nContext'

export default function BestPractices() {
  const { t } = useI18n()
  return <ComingSoon title={t('pages.best.title')} description={t('pages.best.description')} />
}
