import { Link, useLocation } from 'react-router-dom'
import { authLinkState } from '@/auth/returnTo'
import { useI18n } from '@/i18n/I18nContext'

/** Tells a guest why something is not available and leads to sign-in and sign-up. */
export default function LoginHint({ text }: { text: string }) {
  const { t } = useI18n()
  const state = authLinkState(useLocation())
  return (
    <div>
      <p>{text}</p>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link to="/login" state={state} className="btn btn-primary">{t('nav.login')}</Link>
        <Link to="/register" state={state} className="link py-2 font-semibold">{t('nav.register')}</Link>
      </p>
    </div>
  )
}
