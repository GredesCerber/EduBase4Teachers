import { useI18n } from '@/i18n/I18nContext'

export default function Footer() {
  const { t } = useI18n()
  return (
    <footer className="border-t bg-white">
      <div className="container py-6 text-sm text-slate-600 flex flex-col md:flex-row gap-2 md:items-center md:justify-between">
        <div>© {new Date().getFullYear()} EduBase4Teachers</div>
        <div>
          {t('pages.footer.contacts')} <a href="mailto:contact@edubase.local" className="underline">contact@edubase.local</a> <span className="hidden sm:inline">·</span>
          <a href="tel:+7-000-000-00-00" className="underline block sm:inline sm:ml-2 whitespace-nowrap">+7 000 000-00-00</a>
        </div>
      </div>
    </footer>
  )
}
