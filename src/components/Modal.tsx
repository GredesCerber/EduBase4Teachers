import { useI18n } from '@/i18n/I18nContext'
import { useDialog } from '@/utils/useDialog'

type Props = {
  open: boolean
  title?: string
  onClose: () => void
  /** What Escape does when it is not closing: one step back inside the dialog. */
  onEscape?: () => void
  children?: React.ReactNode
}

export default function Modal({ open, title, onClose, onEscape, children }: Props) {
  const { t } = useI18n()
  const dialogRef = useDialog(open, onEscape ?? onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="relative z-10 flex max-h-[94dvh] w-full max-w-4xl flex-col rounded-t-3xl bg-white outline-none focus-visible:shadow-none sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 md:px-8 md:pt-6">
          <h3 className="min-w-0 break-words text-xl leading-tight md:text-[28px]">{title}</h3>
          <CloseButton onClick={onClose} label={t('common.close')} />
        </div>
        <div className="overflow-y-auto px-5 pt-1 pb-6 md:px-8 md:pb-8">{children}</div>
      </div>
    </div>
  )
}

export function CloseButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-sun disabled:opacity-50" aria-label={label} disabled={disabled} onClick={onClick}>
      <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
        <path d="M5 5l14 14M19 5 5 19" />
      </svg>
    </button>
  )
}
