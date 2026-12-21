import ComingSoon from '@/components/ComingSoon'
import { useI18n } from '@/i18n/I18nContext'

export default function Programs() {
  const { t } = useI18n()
  return <ComingSoon title={t('pages.programs.title')} description={t('pages.programs.description')} />
}
