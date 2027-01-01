import { useI18n } from '@/i18n/I18nContext'
import { useDialog } from '@/utils/useDialog'

type Props = {
  open: boolean
  title?: string
  description?: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
  /** Shown in the dialog when the action failed. */
  error?: string | null
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  loading = false,
  error,
}: Props) {
  const { t } = useI18n()
  const dialogRef = useDialog(open, onCancel)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/60" onClick={loading ? undefined : onCancel} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title ?? t('pages.confirm.title')} className="relative w-full max-w-md rounded-3xl bg-white p-6 outline-none focus-visible:shadow-none sm:p-8">
        <h3 className="text-2xl">{title ?? t('pages.confirm.title')}</h3>
        <p className="mt-3">{description ?? t('pages.confirm.description')}</p>
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
        <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={loading}>{cancelText ?? t('common.cancel')}</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={loading}>
            {loading ? t('pages.confirm.deleting') : (confirmText ?? t('common.delete'))}
          </button>
        </div>
      </div>
    </div>
  )
}
