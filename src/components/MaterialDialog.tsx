import { useState } from 'react'
import Cover from '@/components/Cover'
import Modal from '@/components/Modal'
import { incrementView } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'
import type { UserMaterial } from '@/types/material'
import { externalUrl } from '@/utils/link'
import { materialFiles, type MaterialFile } from '@/utils/material'

type Props = {
  material: UserMaterial
  onClose: () => void
  /** The server counted one more view. */
  onViewed: (id: string) => void
}

/** Everything about a material: description, link and files; a PDF or a picture opens in place. */
export default function MaterialDialog({ material: m, onClose, onViewed }: Props) {
  const { t, tp, formatDate, subjectLabel, typeLabel } = useI18n()
  const [preview, setPreview] = useState<MaterialFile | null>(null)
  // The file the reader came back from: its button takes the focus
  const [returned, setReturned] = useState('')
  const files = materialFiles(m)
  const mainFiles = files.filter((f) => f.main)
  const extraFiles = files.filter((f) => !f.main)

  // Opening a file on the page counts as a view of its material
  const openPreview = (file: MaterialFile) => {
    setPreview(file)
    incrementView(m.id)
      .then(() => onViewed(m.id))
      .catch(() => {}) // the preview works without the counter
  }

  const closePreview = () => {
    setReturned(preview?.key ?? '')
    setPreview(null)
  }

  const fileList = (title: string, list: MaterialFile[]) => list.length > 0 && (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-2 divide-y-2 divide-white overflow-hidden rounded-xl bg-sand">
        {list.map((f) => (
          <li key={f.key} className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-2">
            <a href={f.downloadUrl} className="link min-w-0 break-all py-2 font-medium">
              {f.name ? t('materials.downloadFile', { name: f.name }) : t('materials.downloadMain')}
            </a>
            {f.previewUrl && (
              <button type="button" autoFocus={f.key === returned} className="btn btn-outline" onClick={() => openPreview(f)}>{t('materials.viewInBrowser')}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <Modal open title={preview ? preview.name || t('materials.filePreview') : m.title} onClose={onClose} onEscape={preview ? closePreview : undefined}>
      {preview ? (
        <>
          <button type="button" autoFocus className="link mb-3 py-2 font-semibold" onClick={closePreview}>{t('materials.backToDetails')}</button>
          <div className="h-[65dvh] w-full">
            {preview.mimeType.startsWith('image/') ? (
              <img src={preview.previewUrl} alt={preview.name} className="mx-auto max-h-full max-w-full object-contain" />
            ) : (
              <iframe src={preview.previewUrl} title={preview.name || 'PDF'} className="h-full w-full rounded-xl border-2 border-line" />
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:gap-9">
          <Cover subject={m.subject} type={m.type} grade={m.grade} className="w-40 md:w-auto" />
          <div className="space-y-5">
            <div>
              <p className="font-semibold">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}</p>
              <p className="mt-1 text-soft">
                {m.authorName && `${m.authorName}, `}{formatDate(m.createdAt)}<br />
                {tp('materials.viewsCount', m.views ?? 0)}, {tp('materials.downloadsCount', m.downloads ?? 0)}
              </p>
            </div>
            {m.description && <p className="max-w-prose whitespace-pre-wrap break-words text-[17px] leading-relaxed">{m.description}</p>}
            {m.link && (
              <p>{t('materials.link')}: <a href={externalUrl(m.link)} target="_blank" rel="noreferrer" className="link break-all">{m.link}</a></p>
            )}
            {fileList(t('materials.mainFiles'), mainFiles)}
            {fileList(t('materials.extraFiles'), extraFiles)}
          </div>
        </div>
      )}
    </Modal>
  )
}
