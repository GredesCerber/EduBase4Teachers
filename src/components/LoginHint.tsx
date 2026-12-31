import { Link, useLocation } from 'react-router-dom'
import { authLinkState } from '@/auth/returnTo'
import { useI18n } from '@/i18n/I18nContext'

/** Tells a guest why something is not available and leads to sign-in and sign-up. */
export default function LoginHint({ text }: { text: string }) {
  const { t } = useI18n()
  const state = authLinkState(useLocation())
  return (
    <div className="text-slate-600">
      <p>{text}</p>
      <p className="mt-2 flex flex-wrap items-center gap-3">
        <Link to="/login" state={state} className="btn btn-outline">{t('nav.login')}</Link>
        <Link to="/register" state={state} className="underline py-1.5">{t('nav.register')}</Link>
      </p>
    </div>
  )
}
