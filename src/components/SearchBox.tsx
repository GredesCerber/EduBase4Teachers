import type { FormEvent } from 'react'
import { useI18n } from '@/i18n/I18nContext'

type Props = {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  disabled?: boolean
}

/** Large search field of a yellow page top. */
export default function SearchBox({ label, placeholder, value, onChange, onSubmit, disabled }: Props) {
  const { t } = useI18n()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit?.()
  }
  return (
    <form role="search" onSubmit={submit} className="flex w-full items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
      <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5 21 21" />
      </svg>
      <input
        type="search"
        className="min-h-11 min-w-0 flex-1 bg-transparent text-base md:text-lg placeholder:text-soft outline-none focus-visible:shadow-none"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button className="btn btn-primary rounded-xl px-4 md:px-7" disabled={disabled}>{t('common.find')}</button>
    </form>
  )
}
