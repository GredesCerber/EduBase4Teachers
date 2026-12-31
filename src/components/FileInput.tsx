import { useRef, useState } from 'react'
import { useI18n } from '@/i18n/I18nContext'

// The server's limits (server/app.js): the size of a file and the number of files in one request
const MAX_FILE_SIZE = 20 * 1024 * 1024
const MAX_FILES = 10

type FileInputProps = {
  label?: string
  buttonText?: string
  accept?: string
  multiple?: boolean
  disabled?: boolean
  /** How many files can be picked at once. */
  maxFiles?: number
  /** The current selection, when the parent can change it (e.g. removes a file). */
  files?: File[]
  onSelect: (files: File[] | null) => void
  className?: string
  hint?: string
}

export default function FileInput({
  label,
  buttonText,
  accept,
  multiple,
  disabled,
  maxFiles = MAX_FILES,
  onSelect,
  className,
  hint,
  files: controlledFiles,
}: FileInputProps) {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [picked, setPicked] = useState<File[]>([])
  const [emptyNames, setEmptyNames] = useState<string[]>([])
  const [largeNames, setLargeNames] = useState<string[]>([])
  const [tooMany, setTooMany] = useState(false)
  const selected = controlledFiles ?? picked

  const openPicker = () => {
    if (disabled) return
    inputRef.current?.click()
  }

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const all = Array.from(e.target.files || [])
    // The server refuses empty and too large files: leave them out here and say which ones
    const files = all.filter((f) => f.size > 0 && f.size <= MAX_FILE_SIZE)
    setEmptyNames(all.filter((f) => f.size === 0).map((f) => f.name))
    setLargeNames(all.filter((f) => f.size > MAX_FILE_SIZE).map((f) => f.name))
    setTooMany(files.length > maxFiles)
    // Picking the same file again (after removing it) must fire another change event
    e.target.value = ''
    // Nothing usable was picked: the earlier choice stays
    if ((all.length && !files.length) || files.length > maxFiles) return
    setPicked(files)
    onSelect(files.length ? files : null)
  }

  const clear = () => {
    if (inputRef.current) inputRef.current.value = ''
    setPicked([])
    setEmptyNames([])
    setLargeNames([])
    setTooMany(false)
    onSelect(null)
  }

  return (
    <div className={className}>
      {label && <span className="block text-sm font-medium mb-1">{label}</span>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-outline bg-white shadow-sm"
          onClick={openPicker}
          disabled={disabled}
        >
          {buttonText ?? t('pages.fileInput.choose')}
        </button>
        {(selected.length > 0 || emptyNames.length > 0 || largeNames.length > 0 || tooMany) && (
          <button type="button" className="text-sm text-slate-600 hover:text-slate-900" onClick={clear}>{t('pages.fileInput.clear')}</button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept={accept}
        multiple={multiple}
        onChange={onChange}
      />
      {emptyNames.length > 0 && (
        <div role="alert" className="mt-1 text-sm text-red-600 break-words">{t('pages.fileInput.empty', { names: emptyNames.join(', ') })}</div>
      )}
      {largeNames.length > 0 && (
        <div role="alert" className="mt-1 text-sm text-red-600 break-words">{largeNames.join(', ')}: {t('errors.file_too_large')}</div>
      )}
      {tooMany && <div role="alert" className="mt-1 text-sm text-red-600">{t('errors.too_many_files')}</div>}
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
      {selected.length > 0 && (
        <ul className="mt-2 text-sm text-slate-700 space-y-1 list-disc ml-5">
          {selected.map((f, i) => (
            <li key={i}>
              {f.name}
              {f.size ? ` • ${t('pages.fileInput.size', { n: Math.round(f.size / 1024) })}` : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
