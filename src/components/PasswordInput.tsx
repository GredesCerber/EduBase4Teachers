import { useState } from 'react'
import { useI18n } from '@/i18n/I18nContext'

type Props = {
  id?: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
}

/** Password field with a button that shows the typed text. */
export default function PasswordInput({ id, value, onChange, autoComplete }: Props) {
  const { t } = useI18n()
  const [shown, setShown] = useState(false)
  return (
    <span className="relative block">
      <input id={id} className="field pr-12" type={shown ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button
        type="button"
        className="absolute right-0.5 top-0.5 flex size-11 items-center justify-center rounded-full"
        aria-label={shown ? t('pages.auth.hidePassword') : t('pages.auth.showPassword')}
        onClick={() => setShown((v) => !v)}
      >
        <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M4 20 20 4" />}
        </svg>
      </button>
    </span>
  )
}
