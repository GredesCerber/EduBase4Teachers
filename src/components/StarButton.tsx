import { useI18n } from '@/i18n/I18nContext'

type Props = {
  active: boolean
  onClick?: () => void
  disabled?: boolean
  title?: string
  className?: string
}

/** Bookmark of a material: filled when it is saved. */
export default function StarButton({ active, onClick, disabled, title, className = '' }: Props) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex shrink-0 items-center justify-center size-11 rounded-full ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'hover:bg-sun'
      } ${className}`}
      aria-pressed={active}
    >
      <svg
        className="size-6"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3.5h12V21l-6-4.6L6 21z" />
      </svg>
      <span className="sr-only">{active ? t('pages.star.remove') : t('common.save')}</span>
    </button>
  )
}
