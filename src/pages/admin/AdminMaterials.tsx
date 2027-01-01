import { useEffect, useMemo, useState } from 'react'
import Cover from '@/components/Cover'
import { CloseButton } from '@/components/Modal'
import PageHead from '@/components/PageHead'
import Section from '@/components/Section'
import { getMaterials as apiGetMaterials, deleteMaterial as apiDeleteMaterial, editMaterial, getMaterialFiles, deleteAttachment, markAttachmentAsMain, deleteMainFile, serverUrl } from '@/api/axios'
import ConfirmDialog from '@/components/ConfirmDialog'
import type { MaterialType, UserMaterial } from '@/types/material'
import { SUBJECTS_KZ as SUBJECTS, GRADES_KZ as GRADES } from '@/constants/subjects'
import { MATERIAL_TYPES_KZ } from '@/constants/materialTypes'
import { useI18n } from '@/i18n/I18nContext'
import { toMaterial } from '@/utils/material'
import { useDialog } from '@/utils/useDialog'

export default function AdminMaterials() {
  const { t, errorText, subjectLabel, typeLabel } = useI18n()
  const [items, setItems] = useState<UserMaterial[]>([])
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const [grade, setGrade] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState<'new' | 'popular' | 'relevance'>('new')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<UserMaterial | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setError(null)
      try {
      const res = await apiGetMaterials({ q: q.trim(), subject, grade, type, sort, limit: 50, offset: 0 })
      const list = (res.materials || []).map(toMaterial)
      if (!cancelled) setItems(list)
      } catch (e) {
        if (!cancelled) setError(errorText(e, 'admin.loadFailed'))
      }
    })()
    return () => { cancelled = true }
    // errorText changes only with the language; refetching then is unnecessary
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, subject, grade, type, sort])

  const filtered = useMemo(() => items, [items])

  const requestDelete = (id: string) => { setDeletingId(id); setConfirmOpen(true) }
  const handleConfirmDelete = async () => {
    if (!deletingId) return
    try {
      setDeleting(true)
      await apiDeleteMaterial(deletingId)
      setItems((prev) => prev.filter((x) => x.id !== deletingId))
      setConfirmOpen(false)
      setDeletingId(null)
    } catch (e) {
      setError(errorText(e, 'admin.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHead title={t('admin.title')}>
        <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[1.5fr_1fr_1fr_0.8fr_1fr]">
          <label className="col-span-2 block lg:col-span-1">
            <span className="label">{t('admin.search')}</span>
            <input className="field" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">{t('admin.subject')}</span>
            <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">{t('admin.all')}</option>
              {SUBJECTS.map((s) => <option key={s} value={s}>{subjectLabel(s)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('admin.type')}</span>
            <select className="field" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">{t('admin.all')}</option>
              {MATERIAL_TYPES_KZ.map((mt) => <option key={mt} value={mt}>{typeLabel(mt)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('admin.grade')}</span>
            <select className="field" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">{t('admin.all')}</option>
              {GRADES.map((g) => <option key={g} value={g}>{t('common.grade', { n: g })}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('admin.sort')}</span>
            <select className="field" value={sort} onChange={(e) => setSort(e.target.value as any)}>
              <option value="new">{t('admin.sortNew')}</option>
              <option value="popular">{t('admin.sortPopular')}</option>
              <option value="relevance">{t('admin.sortRelevance')}</option>
            </select>
          </label>
        </div>
      </PageHead>

      <div className="wrap space-y-8 py-8 md:py-10">
      <Section title={t('admin.allMaterials')}>
        {error && <div role="alert" className="mb-3 text-sm text-danger">{error}</div>}
        <ul className="divide-y-2 divide-line">
          {filtered.map((m) => (
            <li key={m.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-5 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:gap-x-6">
              <Cover subject={m.subject} type={m.type} grade={m.grade} />
              <div className="min-w-0">
                <div className="text-lg font-semibold leading-snug break-words">{m.title}</div>
                <div className="mt-1 text-soft">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}</div>
                <div className="text-sm text-soft">{t('admin.authorLine', { name: m.authorName ?? '', id: m.authorId ?? '' })}</div>
                {m.description && <div className="text-sm mt-1 whitespace-pre-wrap">{m.description}</div>}
                {(m.fileUrl || (m.attachments || []).some((f: any) => f.is_main === 1)) && (
                  <div className="text-sm mt-1 space-y-1">
                    <div className="font-medium">{t('admin.mainFiles')}</div>
                    <ul>
                      {m.fileUrl && (
                        <li><a href={serverUrl(`/api/materials/${m.id}/download`)} className="link inline-flex break-all py-1.5">{m.fileName || t('admin.downloadFallback')}</a></li>
                      )}
                      {(m.attachments || []).filter((f: any) => f.is_main === 1).map((f: any) => (
                        <li key={f.id}><a href={serverUrl(`/api/files/${f.id}/download`)} className="link inline-flex break-all py-1.5">{f.file_name}</a></li>
                      ))}
                    </ul>
                  </div>
                )}
                {Array.isArray(m.attachments) && m.attachments.filter((f: any) => f.is_main !== 1).length > 0 && (
                  <div className="text-sm mt-2 space-y-1">
                    <div className="font-medium">{t('admin.extraFiles')}</div>
                    <ul>
                      {m.attachments.filter((f: any) => f.is_main !== 1).map((f) => (
                        <li key={f.id}><a href={serverUrl(`/api/files/${f.id}/download`)} className="link inline-flex break-all py-1.5">{f.file_name}</a></li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="col-start-2 flex items-start gap-5 sm:col-start-3">
                <button type="button" className="link py-2" onClick={() => { setEditTarget(m); setEditOpen(true) }}>{t('common.edit')}</button>
                <button type="button" className="link-danger py-2" onClick={() => requestDelete(m.id)}>{t('common.delete')}</button>
              </div>
            </li>
          ))}
          {items.length === 0 && <li className="p-4 text-soft">{t('admin.notFound')}</li>}
        </ul>
      </Section>

      <ConfirmDialog
        open={confirmOpen}
        title={t('admin.deleteTitle')}
        description={t('admin.deleteDesc')}
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        onConfirm={handleConfirmDelete}
        onCancel={() => { if (deleting) return; setConfirmOpen(false); setDeletingId(null) }}
        loading={deleting}
      />

      {editOpen && editTarget && (
        <EditMaterialDialog
          material={editTarget}
          onClose={() => { setEditOpen(false); setEditTarget(null) }}
          onSaved={(updated) => {
            setItems((prev) => prev.map((x) => x.id === updated.id ? { ...x, ...updated } : x))
            setEditOpen(false)
            setEditTarget(null)
          }}
          onFilesChange={(change) => setItems((prev) => prev.map((x) => x.id === editTarget.id ? { ...x, ...change(x) } : x))}
        />
      )}
      </div>
    </>
  )
}

function EditMaterialDialog({ material, onClose, onSaved, onFilesChange }: { material: UserMaterial; onClose: () => void; onSaved: (m: UserMaterial) => void; onFilesChange: (change: (m: UserMaterial) => Partial<UserMaterial>) => void }) {
  const { t, errorText, subjectLabel, typeLabel } = useI18n()
  const [title, setTitle] = useState(material.title)
  const [subject, setSubject] = useState(material.subject)
  const [grade, setGrade] = useState(material.grade)
  const [typeV, setTypeV] = useState<MaterialType>(material.type)
  const [link, setLink] = useState(material.link || '')
  const [description, setDescription] = useState(material.description || '')
  // Uploading new files from admin dialog is not included in this release; keep it simple
  const [attachments, setAttachments] = useState<any[]>(Array.isArray(material.attachments) ? material.attachments : [])
  const [mainName, setMainName] = useState<string | undefined>(material.fileName)
  const [mainMeta, setMainMeta] = useState<{ fileUrl?: string; size?: number; mimeType?: string }>({ fileUrl: material.fileUrl, size: material.size, mimeType: material.mimeType })
  const [editUploadPct, _setEditUploadPct] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  // Save and the file buttons wait for each other: Save would put a file deleted meanwhile back on the list
  const [filesBusy, setFilesBusy] = useState(false)
  // While a save or a change of a file is running, the dialog stays: closed, it could not take the change into account or
  // tell that a save failed, and the end of the save would close the dialog of another material opened meanwhile
  const busy = saving || filesBusy
  const close = () => { if (!busy) onClose() }
  // Escape must not throw away typed changes
  const [touched, setTouched] = useState(false)
  const dialogRef = useDialog(true, () => { if (!touched) close() })
  const canSave = title && subject && grade && typeV

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    try {
      setSaving(true)
      await editMaterial(material.id, { title, subject, grade, type: typeV, description, link })
      // Adding new files can be implemented here if needed (uploadMainFiles / uploadExtraFiles)
      let files = attachments
      try {
        files = (await getMaterialFiles(material.id)).files || []
      } catch (refreshError) {
        // The edit is saved; only the list of files stays as it was
        console.error(refreshError)
      }
      onSaved({
        ...material,
        title, subject, grade, type: typeV,
        link: link || undefined,
        description: description || null,
        attachments: files,
        fileName: mainName,
        fileUrl: mainMeta.fileUrl,
        size: mainMeta.size,
        mimeType: mainMeta.mimeType,
      })
    } catch (e) {
      alert(errorText(e, 'admin.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  // These buttons act at once, so the list behind the dialog changes with them: Cancel does not bring a file back
  const removeMainFile = async () => {
    if (!confirm(t('admin.confirmDeleteMain'))) return
    setFilesBusy(true)
    try {
      const files = (await deleteMainFile(material.id)).files || []
      const noMain = { fileUrl: undefined, size: undefined, mimeType: undefined }
      setMainName(undefined)
      setMainMeta(noMain)
      setAttachments(files)
      onFilesChange(() => ({ ...noMain, fileName: undefined, attachments: files }))
    } catch (e) {
      alert(errorText(e, 'admin.deleteMainFailed'))
    } finally {
      setFilesBusy(false)
    }
  }

  const removeAttachment = async (id: number) => {
    if (!confirm(t('admin.confirmDeleteFile'))) return
    setFilesBusy(true)
    try {
      await deleteAttachment(id)
      setAttachments((prev) => prev.filter((x: any) => x.id !== id))
      onFilesChange((m) => ({ attachments: (m.attachments || []).filter((x) => x.id !== id) }))
    } catch (e) {
      alert(errorText(e, 'admin.actionFailed'))
    } finally {
      setFilesBusy(false)
    }
  }

  const makeMain = async (id: number) => {
    setFilesBusy(true)
    try {
      const files = (await markAttachmentAsMain(id)).files || []
      setAttachments(files)
      onFilesChange(() => ({ attachments: files }))
    } catch (e) {
      alert(errorText(e, 'admin.actionFailed'))
    } finally {
      setFilesBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-ink/60 z-0" onClick={close} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('admin.editTitle')} className="outline-none relative z-10 bg-white w-full max-w-3xl max-h-[90dvh] overflow-y-auto scroll-pt-20 scroll-pb-24 rounded-3xl focus-visible:shadow-none">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 pt-5 pb-3 md:px-8">
          <h3 className="text-2xl">{t('admin.editTitle')}</h3>
          <CloseButton onClick={close} label={t('common.close')} disabled={busy} />
        </div>
        <form className="space-y-8 px-5 pt-3 md:px-8" onChange={() => setTouched(true)} onSubmit={submit}>
          {/* What is changed during a save would not be in it */}
          <fieldset disabled={saving} className="min-w-0">
            <h4 className="mb-4 text-lg font-bold">{t('admin.basicInfo')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="label">{t('admin.name')}</span>
                <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="block">
                <span className="label">{t('admin.link')}</span>
                <input className="field" value={link} onChange={(e) => setLink(e.target.value)} />
              </label>
              <label className="block md:col-span-2">
                <span className="label">{t('admin.description')}</span>
                <textarea className="field min-h-28" value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <label className="block">
                <span className="label">{t('admin.subject')}</span>
                <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
                  {SUBJECTS.map((s) => <option key={s} value={s}>{subjectLabel(s)}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="label">{t('admin.grade')}</span>
                  <select className="field" value={grade} onChange={(e) => setGrade(e.target.value)}>
                    {GRADES.map((g) => <option key={g} value={g}>{t('common.grade', { n: g })}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="label">{t('admin.type')}</span>
                  <select className="field" value={typeV} onChange={(e) => setTypeV(e.target.value as MaterialType)}>
                    {MATERIAL_TYPES_KZ.map((mt) => <option key={mt} value={mt}>{typeLabel(mt)}</option>)}
                  </select>
                </label>
              </div>
            </div>
          </fieldset>
          <div>
            <h4 className="mb-4 text-lg font-bold">{t('admin.files')}</h4>
            <fieldset disabled={busy} className="min-w-0 rounded-2xl p-4 mb-5 bg-sand text-sm space-y-3 disabled:opacity-60">
              <div>
                <div className="font-medium">{t('admin.mainFiles')}</div>
                <ul>
                  {mainName && (
                    <li className="flex items-center gap-2 break-all">
                      <span>{mainName} <span className="text-soft">{t('admin.current')}</span></span>
                      <button type="button" className="link-danger shrink-0 py-1.5" onClick={removeMainFile}>{t('common.delete')}</button>
                    </li>
                  )}
                  {attachments.filter((f: any) => f.is_main === 1).map((f: any) => (
                    <li key={f.id} className="flex items-center gap-2">
                      <a href={serverUrl(`/api/files/${f.id}/download`)} className="link break-all py-1.5">{f.file_name}</a>
                      <button type="button" className="link-danger py-1.5" onClick={() => removeAttachment(f.id)}>{t('common.delete')}</button>
                    </li>
                  ))}
                  {(!mainName && attachments.filter((f: any) => f.is_main === 1).length === 0) && (
                    <li className="text-soft">{t('admin.noMainFiles')}</li>
                  )}
                </ul>
              </div>
              <div>
                <div className="font-medium">{t('admin.extraFiles')}</div>
                {Array.isArray(attachments) && attachments.filter((f: any) => f.is_main !== 1).length > 0 ? (
                  <ul>
                    {attachments.filter((f: any) => f.is_main !== 1).map((f: any) => (
                      <li key={f.id} className="flex items-center gap-2">
                        <a href={serverUrl(`/api/files/${f.id}/download`)} className="link break-all py-1.5">{f.file_name}</a>
                        <button type="button" className="link py-1.5" onClick={() => makeMain(f.id)}>{t('admin.markMain')}</button>
                        <button type="button" className="link-danger py-1.5" onClick={() => removeAttachment(f.id)}>{t('common.delete')}</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-soft">{t('admin.noExtraFiles')}</div>
                )}
              </div>
            </fieldset>
            <div className="text-sm text-soft">{t('admin.addFilesNote')}</div>
          </div>
          <div className="sticky bottom-0 z-10 -mx-5 border-t-2 border-line bg-white px-5 py-4 md:-mx-8 md:px-8 flex items-center justify-end gap-2">
            <button type="button" className="btn btn-outline" disabled={busy} onClick={close}>{t('common.cancel')}</button>
            <button disabled={!canSave || busy} className="btn btn-primary">{saving ? t('common.saving') : t('common.save')}</button>
            {editUploadPct !== null && (
              <div className="h-2 bg-line rounded overflow-hidden w-40">
                <div className="h-full bg-ink transition-[width] duration-200" style={{ width: `${editUploadPct}%` }} />
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
