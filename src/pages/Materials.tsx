import { useEffect, useMemo, useRef, useState } from 'react'
import type { SavedMaterial } from '@/types/material'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { SUBJECTS_KZ as SUBJECTS, GRADES_KZ as GRADES } from '@/constants/subjects'
import { addFavorite as apiAddFavorite, removeFavorite as apiRemoveFavorite, getMaterials, getFavoriteMaterials, incrementView, serverUrl } from '@/api/axios'
import Section from '@/components/Section'
import type { UserMaterial } from '@/types/material'
import { MATERIAL_TYPES_KZ } from '@/constants/materialTypes'
import StarButton from '@/components/StarButton'
import ConfirmDialog from '@/components/ConfirmDialog'
import Modal from '../components/Modal'
import { useI18n } from '@/i18n/I18nContext'
import { externalUrl } from '@/utils/link'

// Use centralized MaterialType

type Preview = { url: string; type: string; name?: string }

export default function Materials() {
  const { user } = useAuth()
  const { t, errorText, formatDate, formatNumber, subjectLabel, typeLabel } = useI18n()
  const userId = user?.id
  const [subject, setSubject] = useState('')
  const [grade, setGrade] = useState('')
  const [type, setType] = useState('')
  const [items, setItems] = useState<UserMaterial[]>([])
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'new' | 'popular' | 'relevance'>('new')
  const [saved, setSaved] = useState<SavedMaterial[]>([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingUnsaveId, setPendingUnsaveId] = useState<number | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [page, setPage] = useState(1)
  const limit = 20
  const [hasMore, setHasMore] = useState(false)
  const [debouncedQ, setDebouncedQ] = useState('')
  const [loading, setLoading] = useState(true)
  // The raw error is kept so the message is translated at render time (and follows a language switch)
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null)

  // Debounce text search to reduce server load
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q.trim()), 300)
    return () => clearTimeout(id)
  }, [q])

  useEffect(() => {
    // Ignore responses of requests that were superseded by newer filters
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
      const hasQuery = Boolean(debouncedQ)
      const effectiveSort = hasQuery ? (sort === 'popular' ? 'popular' : 'relevance') : sort
      const res = await getMaterials({ q: debouncedQ, subject, grade, type, limit, offset: (page - 1) * limit, sort: effectiveSort })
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
        views: m.views || 0,
        downloads: m.downloads || 0,
        attachments: m.attachments || [],
      }))
      if (cancelled) return
      setItems(list)
      setHasMore(list.length === limit)
      } catch (e) {
        if (cancelled) return
        setItems([])
        setHasMore(false)
        setLoadError({ error: e })
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [debouncedQ, subject, grade, type, sort, page])

  // Reset page when filters change (except sort change to relevance default handled above)
  useEffect(() => { setPage(1) }, [q, subject, grade, type])

  // no-op: saved state is purely server-synced for authorized users

  // When user logs in, sync server favorites into local saved
  useEffect(() => {
    (async () => {
      if (!userId) return
      try {
        const res = await getFavoriteMaterials()
        const list: SavedMaterial[] = (res.materials || []).map((m: any) => ({ id: Number(m.id), title: m.title, subject: m.subject, grade: m.grade, type: m.type }))
        setSaved(list)
      } catch {
        // ignore
      }
    })()
  }, [userId])

  const pendingStars = useRef(new Set<number>())
  const isSaved = (id: number | string) => saved.some((s) => s.id === Number(id))
  // toggleSaved handled inline in StarButton onClick with server sync

  const confirmUnsave = () => {
    if (pendingUnsaveId == null) return
    setSaved((prev) => prev.filter((x) => x.id !== pendingUnsaveId))
    setPendingUnsaveId(null)
    setConfirmOpen(false)
  }

  // Opening a file on the page counts as a view of its material
  const openPreview = (materialId: string, file: Preview) => {
    setPreview(file)
    incrementView(materialId)
      .then(() => setItems((prev) => prev.map((m) => (m.id === materialId ? { ...m, views: (m.views ?? 0) + 1 } : m))))
      .catch(() => {}) // the preview works without the counter
  }

  const list = useMemo(() => items, [items])

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('nav.materials')}</h1>
        <Link to="/account/my" className="btn btn-outline bg-white">{t('account.add.title')}</Link>
      </div>

      <Section>
        <div className="grid gap-4">
          <label className="block">
            <span className="block text-sm font-medium mb-1">{t('materials.searchByTitle')}</span>
            <input
              className="border rounded-md p-2 w-full"
              placeholder={t('materials.searchPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <div className="grid gap-x-3 gap-y-4 md:gap-4 grid-cols-1 min-[24rem]:grid-cols-[4fr_3fr] md:grid-cols-5 items-end">
            <label className="block">
              <span className="block text-sm font-medium mb-1">{t('materials.subject')}</span>
              <select className="border rounded-md p-2 w-full" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">{t('materials.allSubjects')}</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{subjectLabel(s)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1">{t('materials.type')}</span>
              <select className="border rounded-md p-2 w-full" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">{t('materials.allTypes')}</option>
                {MATERIAL_TYPES_KZ.map((mt) => (
                  <option key={mt} value={mt}>{typeLabel(mt)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1">{t('materials.sort')}</span>
              <select className="border rounded-md p-2 w-full" value={sort} onChange={(e) => setSort(e.target.value as any)}>
                <option value="new">{t('materials.sortNew')}</option>
                <option value="popular">{t('materials.sortPopular')}</option>
                <option value="relevance">{t('materials.sortRelevance')}</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-medium mb-1">{t('materials.grade')}</span>
              <select className="border rounded-md p-2 w-full" value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="">{t('materials.allGrades')}</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>{t('common.grade', { n: g })}</option>
                ))}
              </select>
            </label>
            <div className="min-[24rem]:col-span-2 md:col-span-1 flex self-end md:justify-end md:justify-self-end">
              <button
                type="button"
                className="px-4 py-2 rounded-md border hover:bg-slate-50 bg-white"
                onClick={() => { setQ(''); setSubject(''); setType(''); setGrade(''); setSort('new') }}
              >
                {t('materials.resetFilters')}
              </button>
            </div>
          </div>
          {(q || subject || type || grade) && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm text-slate-600 mr-1">{t('materials.activeFilters')}</span>
              {q && <span className="px-2 py-1 rounded-full text-xs bg-sky-100 text-sky-800">{t('common.search')}: “{q}”</span>}
              {subject && <span className="px-2 py-1 rounded-full text-xs bg-sky-100 text-sky-800">{subjectLabel(subject)}</span>}
              {type && <span className="px-2 py-1 rounded-full text-xs bg-sky-100 text-sky-800">{typeLabel(type)}</span>}
              {grade && <span className="px-2 py-1 rounded-full text-xs bg-sky-100 text-sky-800">{t('common.grade', { n: grade })}</span>}
            </div>
          )}
        </div>
      </Section>

      <Section title={t('materials.list')}>
        <ul className="divide-y">
          {list.map((m) => (
            <li key={m.id} className="py-4 sm:px-4 hover:bg-sky-50 flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="font-medium break-words sm:truncate" title={m.title}>{m.title}</div>
                <div className="text-sm text-slate-600">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}</div>
                {m.authorName && (
                  <div className="text-sm text-slate-700">{t('common.author')}: {m.authorName}</div>
                )}
                <div className="text-xs text-slate-500 mt-1">{t('materials.views')}: {formatNumber(m.views ?? 0)} · {t('materials.downloads')}: {formatNumber(m.downloads ?? 0)}<span className="sm:hidden"> · {formatDate(m.createdAt)}</span></div>
                {m.link && (
                  <div className="text-sm mt-1">
                    {t('materials.link')}: <a href={externalUrl(m.link)} target="_blank" rel="noreferrer" className="underline">{t('materials.linkOpen')}</a>
                  </div>
                )}
                {/* Main and additional files */}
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
                                <div className="flex flex-wrap items-center gap-x-5">
                                  <a href={serverUrl(`/api/materials/${m.id}/download`)} className="underline break-all py-1.5 sm:py-0">
                                    {m.fileName ? t('materials.downloadFile', { name: m.fileName }) : t('materials.downloadMain')}
                                  </a>
                                  {m.mimeType?.startsWith('image/') && m.fileUrl && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: m.fileUrl!, type: m.mimeType!, name: m.fileName })}>{t('materials.preview')}</button>
                                  )}
                                  {m.mimeType === 'application/pdf' && m.fileUrl && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: m.fileUrl!, type: m.mimeType!, name: m.fileName })}>{t('materials.viewInBrowser')}</button>
                                  )}
                                </div>
                              </li>
                            )}
                            {mainFiles.map((f: any) => (
                              <li key={f.id}>
                                <div className="flex flex-wrap items-center gap-x-5">
                                  <a href={serverUrl(`/api/files/${f.id}/download`)} className="underline break-all py-1.5 sm:py-0">{t('materials.downloadFile', { name: f.file_name })}</a>
                                  {String(f.mime_type || '').startsWith('image/') && f.file_url && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: f.file_url, type: f.mime_type, name: f.file_name })}>{t('materials.preview')}</button>
                                  )}
                                  {f.mime_type === 'application/pdf' && f.file_url && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: f.file_url, type: f.mime_type, name: f.file_name })}>{t('materials.viewInBrowser')}</button>
                                  )}
                                </div>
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
                                <div className="flex flex-wrap items-center gap-x-5">
                                  <a href={serverUrl(`/api/files/${f.id}/download`)} className="underline break-all py-1.5 sm:py-0">{t('materials.downloadFile', { name: f.file_name })}</a>
                                  {String(f.mime_type || '').startsWith('image/') && f.file_url && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: f.file_url, type: f.mime_type, name: f.file_name })}>{t('materials.preview')}</button>
                                  )}
                                  {f.mime_type === 'application/pdf' && f.file_url && (
                                    <button className="text-primary-700 underline py-1.5 sm:py-0" onClick={() => openPreview(m.id, { url: f.file_url, type: f.mime_type, name: f.file_name })}>{t('materials.viewInBrowser')}</button>
                                  )}
                                </div>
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
                  title={!user ? t('materials.loginToSave') : isSaved(m.id) ? t('materials.removeFromFavorites') : t('materials.addToFavorites')}
                  active={isSaved(m.id)}
                  onClick={async () => {
                    const idNum = Number(m.id)
                    const mine = user && m.authorId === user.id
                    if (mine) return
                    if (!user) return
                    // A second click before the reply would send the same request twice
                    if (pendingStars.current.has(idNum)) return
                    pendingStars.current.add(idNum)
                    try {
                      if (isSaved(idNum)) {
                        await apiRemoveFavorite(idNum)
                        setSaved((prev) => prev.filter((x) => x.id !== idNum))
                      } else {
                        await apiAddFavorite(idNum)
                        const entry: SavedMaterial = { id: idNum, title: m.title, subject: m.subject, grade: m.grade, type: m.type }
                        setSaved((prev) => [entry, ...prev])
                      }
                    } catch {
                      // ignore
                    } finally {
                      pendingStars.current.delete(idNum)
                    }
                  }}
                  disabled={!user || (user ? m.authorId === user.id : false)}
                  className={isSaved(m.id) ? 'text-yellow-500' : 'text-slate-500 hover:text-yellow-500'}
                />
              </div>
            </li>
          ))}
          {loadError && <li role="alert" className="p-4 text-red-600">{errorText(loadError.error, 'materials.loadError')}</li>}
          {!loadError && loading && list.length === 0 && <li className="p-4 text-slate-500">{t('common.loading')}</li>}
          {!loadError && !loading && list.length === 0 && <li className="p-4 text-slate-500">{t(q || subject || type || grade ? 'materials.notFound' : 'materials.empty')}</li>}
        </ul>
      </Section>
      <div className="flex items-center justify-between">
        <button
          type="button"
          className="px-3 py-2 rounded-md border bg-white disabled:opacity-50"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1}
        >
          {t('common.prev')}
        </button>
        <div className="text-sm text-slate-600">{page}</div>
        <button
          type="button"
          className="px-3 py-2 rounded-md border bg-white disabled:opacity-50"
          onClick={() => setPage((p) => (hasMore ? p + 1 : p))}
          disabled={!hasMore}
        >
          {t('common.next')}
        </button>
      </div>
      <Modal open={!!preview} title={preview?.name || t('materials.filePreview')} onClose={() => setPreview(null)}>
        {preview && (
          <div className="w-full h-[70vh]">
            {preview.type.startsWith('image/') ? (
              <img src={serverUrl(preview.url)} alt={preview.name || ''} className="max-h-full max-w-full object-contain mx-auto" />
            ) : preview.type === 'application/pdf' ? (
              <iframe src={serverUrl(preview.url)} title={preview.name || 'PDF'} className="w-full h-full border" />
            ) : (
              <div className="text-sm text-slate-600">{t('materials.previewNotAvailable')}</div>
            )}
          </div>
        )}
      </Modal>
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
