import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AccountNav from '@/components/AccountNav'
import type { UserMaterial } from '@/types/material'
import { getFavoriteMaterials, removeFavorite as apiRemoveFavorite, serverUrl } from '@/api/axios'
import StarButton from '@/components/StarButton'
import ConfirmDialog from '@/components/ConfirmDialog'
import { useI18n } from '@/i18n/I18nContext'
import { externalUrl } from '@/utils/link'

export default function SavedMaterials() {
  const { t, errorText, formatDate, subjectLabel, typeLabel } = useI18n()
  const [all, setAll] = useState<UserMaterial[]>([])
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null)
  const [removeError, setRemoveError] = useState<{ error: unknown } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingUnsaveId, setPendingUnsaveId] = useState<number | null>(null)

  useEffect(() => {
    (async () => {
      const res = await getFavoriteMaterials()
      const list: UserMaterial[] = res.materials.map((m: any) => ({
        id: String(m.id),
        title: m.title,
        subject: m.subject,
        grade: m.grade,
        type: m.type,
        authorName: m.author_name,
        authorId: m.author_id,
        description: m.description ?? null,
        link: m.link || undefined,
        fileUrl: m.file_url || undefined,
        fileName: m.file_name || undefined,
        size: m.size || undefined,
        mimeType: m.mime_type || undefined,
        createdAt: m.created_at,
        attachments: m.attachments || [],
      }))
      setAll(list)
    })().catch((error) => setLoadError({ error }))
  }, [])

  const isSaved = (id: number | string) => all.some((m) => Number(m.id) === Number(id))
  const requestUnsave = (id: number) => {
    setPendingUnsaveId(id)
    setConfirmOpen(true)
  }
  const confirmUnsave = async () => {
    if (pendingUnsaveId == null) return
    setRemoveError(null)
    try {
      await apiRemoveFavorite(pendingUnsaveId)
      setAll((prev) => prev.filter((x) => Number(x.id) !== pendingUnsaveId))
    } catch (error) {
      setRemoveError({ error })
    }
    setPendingUnsaveId(null)
    setConfirmOpen(false)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('nav.account')}</h1>
      <AccountNav />

      <section className="space-y-3">
        <h2 className="font-semibold">{t('nav.saved')}</h2>
        {removeError && <div role="alert" className="text-sm text-red-600">{errorText(removeError.error, 'admin.actionFailed')}</div>}
        <ul className="divide-y bg-white border rounded-md">
          {all.map((m) => (
            <li key={m.id} className="p-4 hover:bg-sky-50 flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="font-medium break-words sm:truncate" title={m.title}>{m.title}</div>
                <div className="text-sm text-slate-600">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}<span className="sm:hidden"> · {formatDate(m.createdAt)}</span></div>
                {m.authorName && (
                  <div className="text-sm text-slate-700">{t('common.author')}: {m.authorName}</div>
                )}
                {m.link && (
                  <div className="text-sm mt-1">
                    {t('materials.link')}: <a href={externalUrl(m.link)} target="_blank" rel="noreferrer" className="underline">{t('materials.linkOpen')}</a>
                  </div>
                )}
                {(() => {
                  const attachments = Array.isArray(m.attachments) ? m.attachments : []
                  const mainFiles = attachments.filter((f: any) => f?.is_main === 1)
                  const extraFiles = attachments.filter((f: any) => f?.is_main !== 1)
                  const hasLegacyMain = Boolean(m.fileUrl)
                  return (
                    <>
                      {(hasLegacyMain || mainFiles.length > 0) && (
                        <div className="text-sm mt-2 space-y-1">
                          <div className="font-medium">{t('materials.mainFiles')}:</div>
                          <ul className="list-disc ml-5">
                            {hasLegacyMain && (
                              <li>
                                <a href={serverUrl(`/api/materials/${m.id}/download`)} className="inline-flex underline break-all py-1.5 sm:py-0">
                                  {m.fileName || t('materials.downloadMain')}
                                </a>
                              </li>
                            )}
                            {mainFiles.map((f: any) => (
                              <li key={f.id}>
                                <a href={serverUrl(`/api/files/${f.id}/download`)} className="inline-flex underline break-all py-1.5 sm:py-0">{f.file_name}</a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {extraFiles.length > 0 && (
                        <div className="text-sm mt-2 space-y-1">
                          <div className="font-medium">{t('materials.extraFiles')}:</div>
                          <ul className="list-disc ml-5">
                            {extraFiles.map((f: any) => (
                              <li key={f.id}>
                                <a href={serverUrl(`/api/files/${f.id}/download`)} className="inline-flex underline break-all py-1.5 sm:py-0">{f.file_name}</a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )
                })()}
                {m.description && (
                  <div className="text-sm mt-2 whitespace-pre-wrap">{m.description}</div>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:block text-xs text-slate-500 whitespace-nowrap self-start">
                  {formatDate(m.createdAt)}
                </div>
                <StarButton
                  title={t('materials.removeFromSaved')}
                  active={isSaved(m.id)}
                  onClick={() => requestUnsave(Number(m.id))}
                  className={'text-yellow-500'}
                />
              </div>
            </li>
          ))}
          {loadError && <li role="alert" className="p-4 text-red-600">{errorText(loadError.error, 'materials.loadError')}</li>}
          {!loadError && all.length === 0 && (
            <li className="p-4 text-slate-500">
              <p>{t('materials.savedEmpty')}</p>
              <Link to="/materials" className="btn btn-outline mt-3">{t('pages.home.toMaterials')}</Link>
            </li>
          )}
        </ul>
      </section>
      <ConfirmDialog
        open={confirmOpen}
        title={t('materials.removeSavedTitle')}
        description={t('materials.removeSavedDesc')}
        confirmText={t('materials.remove')}
        cancelText={t('common.cancel')}
        onConfirm={confirmUnsave}
        onCancel={() => { setConfirmOpen(false); setPendingUnsaveId(null) }}
      />
    </div>
  )
}
