import { useEffect, useMemo, useState } from 'react'
import AccountHead from '@/components/AccountHead'
import Cover from '@/components/Cover'
import { CloseButton } from '@/components/Modal'
import Section from '@/components/Section'
import { createMaterial, getMyMaterials as apiGetMyMaterials, deleteMaterial as apiDeleteMaterial, editMaterial, uploadExtraFiles, getMaterialFiles, deleteAttachment, uploadMainFiles, markAttachmentAsMain, deleteMainFile, serverUrl } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'
import { useDialog } from '@/utils/useDialog'
import { externalUrl } from '@/utils/link'
import { toMaterial } from '@/utils/material'
import ConfirmDialog from '@/components/ConfirmDialog'
import type { MaterialType, UserMaterial } from '@/types/material'
import { SUBJECTS_KZ as SUBJECTS, GRADES_KZ as GRADES } from '@/constants/subjects'
import FileInput from '@/components/FileInput'
import { MATERIAL_TYPES_KZ } from '@/constants/materialTypes'

type FormState = {
  title: string
  subject: string
  grade: string
  type: MaterialType | ''
  link: string
  description: string
  file?: File | null
  files?: File[]
  extraFiles?: File[]
}

const TYPES: MaterialType[] = MATERIAL_TYPES_KZ

export default function MyMaterials() {
  const { t, locale, errorText, subjectLabel, typeLabel } = useI18n()
  const [form, setForm] = useState<FormState>({ title: '', subject: '', grade: '', type: '', link: '', description: '', file: null, files: [], extraFiles: [] })
  const [items, setItems] = useState<UserMaterial[]>([])
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<UserMaterial | null>(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'new' | 'old' | 'title'>('new')
  const [fileKey, setFileKey] = useState(0)
  const [extraKey, setExtraKey] = useState(0)

  useEffect(() => {
    let ignore = false
    ;(async () => {
      try {
        const res = await apiGetMyMaterials()
        if (!ignore) {
          const list = res.materials.map(toMaterial)
          setItems(list)
        }
      } catch (e) {
        if (!ignore) setLoadError({ error: e })
      }
    })()
    return () => {
      ignore = true
    }
  }, [])

  const canSubmit = useMemo(() => {
    const hasAnyMain = (form.files && form.files.length) || form.file
    return Boolean(form.title && form.subject && form.grade && form.type && hasAnyMain)
  }, [form])

  const filtered = useMemo(() => {
    const q = search.trim().normalize('NFC').toLowerCase()
    let arr = q
      ? items.filter((m) =>
          m.title.toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q) ||
          m.subject.toLowerCase().includes(q)
        )
      : items
    if (sort === 'title') arr = arr.slice().sort((a, b) => a.title.localeCompare(b.title, locale))
    else if (sort === 'old') arr = arr.slice().sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1))
    else arr = arr.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    return arr
  }, [items, search, sort, locale])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setError(null)
    setUploading(true)
    try {
      // Send only the first main file with create; then upload the rest as mains
      const mainFiles = (form.files && form.files.length) ? form.files : (form.file ? [form.file] : [])
      const [firstMain, ...restMains] = mainFiles
      const resp = await createMaterial({
        title: form.title.trim(),
        subject: form.subject,
        grade: form.grade,
        type: form.type as MaterialType,
        description: form.description.trim() || undefined,
        link: form.link.trim() || undefined,
        file: firstMain || null,
      }, (p) => setUploadPct(p))
      const m = resp.material
      // The material exists from here on: a failed upload must not keep the form filled,
      // or saving again would create a duplicate
      const failures: unknown[] = []
      const uploadRest = async (send: typeof uploadExtraFiles, files: File[] | undefined) => {
        if (!files?.length) return
        try {
          setUploadPct(0)
          await send(m.id, files, (p) => setUploadPct(p))
        } catch (e) {
          failures.push(e)
        }
      }
      await uploadRest(uploadMainFiles, restMains)
      await uploadRest(uploadExtraFiles, form.extraFiles)
      // Fetch canonical attachments list from server
      let attachments: NonNullable<UserMaterial['attachments']> = []
      try {
        attachments = (await getMaterialFiles(m.id)).files || []
      } catch (e) {
        console.error(e)
      }
      setItems((prev) => [{ ...toMaterial(m), attachments }, ...prev])
      setForm({ title: '', subject: '', grade: '', type: '', link: '', description: '', file: null, files: [], extraFiles: [] })
      // reset file pickers visual state
      setFileKey((k) => k + 1)
      setExtraKey((k) => k + 1)
      if (failures.length) {
        setError(`${t('account.error.partialUpload')} (${errorText(failures[0], 'account.error.upload')})`)
      }
    } catch (err) {
      setError(errorText(err, 'account.error.upload'))
    } finally {
      setUploading(false)
      setUploadPct(null)
    }
  }

  const requestDelete = (id: string) => {
    setDeletingId(id)
    setConfirmOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!deletingId) return
    try {
      setDeleting(true)
      await apiDeleteMaterial(deletingId)
      setItems((prev) => prev.filter((x) => x.id !== deletingId))
      setConfirmOpen(false)
      setDeletingId(null)
    } catch (e) {
      setError(errorText(e, 'account.error.delete'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <AccountHead />
      <div className="wrap space-y-8 py-8 md:py-10">

      <Section title={t('account.add.title')} description={t('account.add.description')}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
        <form onSubmit={onSubmit} className="space-y-8">
          {/* Emptied after the save, so it takes no changes while the save is running */}
          <fieldset disabled={uploading} className="min-w-0">
            <h3 className="mb-4 text-lg">{t('account.section.basic')}</h3>
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
              <label className="block">
                <span className="label">{t('account.field.title')}</span>
                <input className="field" value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />
              </label>
              <label className="block">
                <span className="label">{t('account.field.subject')}</span>
                <select className="field" value={form.subject} onChange={(e) => setForm((s) => ({ ...s, subject: e.target.value }))}>
                  <option value="">{t('account.placeholder.subject')}</option>
                  {SUBJECTS.map((s) => (<option key={s} value={s}>{subjectLabel(s)}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="label">{t('account.field.grade')}</span>
                <select className="field" value={form.grade} onChange={(e) => setForm((s) => ({ ...s, grade: e.target.value }))}>
                  <option value="">{t('account.placeholder.grade')}</option>
                  {GRADES.map((g) => (<option key={g} value={g}>{t('common.grade', { n: g })}</option>))}
                </select>
              </label>
              <label className="block">
                <span className="label">{t('account.field.type')}</span>
                <select className="field" value={form.type} onChange={(e) => setForm((s) => ({ ...s, type: e.target.value as MaterialType }))}>
                  <option value="">{t('account.placeholder.type')}</option>
                  {TYPES.map((ty) => (<option key={ty} value={ty}>{typeLabel(ty)}</option>))}
                </select>
              </label>
            </div>
          </fieldset>
          <fieldset disabled={uploading} className="min-w-0">
            <h3 className="mb-4 text-lg">{t('account.section.descLink')}</h3>
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="label">{t('account.field.descriptionOptional')}</span>
                <textarea className="field min-h-28" placeholder={t('account.placeholder.description')} value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />
              </label>
              <label className="block">
                <span className="label">{t('account.field.linkOptional')}</span>
                <input className="field" placeholder="https://..." value={form.link} onChange={(e) => setForm((s) => ({ ...s, link: e.target.value }))} />
              </label>
            </div>
          </fieldset>
          <fieldset disabled={uploading} className="min-w-0">
            <h3 className="mb-4 text-lg">{t('account.section.files')}</h3>
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
              <FileInput
                label={t('account.file.main')}
                buttonText={t('account.file.pick')}
                accept=".doc,.docx,.ppt,.pptx,.pdf,.jpg,.jpeg,.png"
                multiple
                // The first goes with the material itself, the others in a second request
                maxFiles={11}
                files={form.files ?? []}
                onSelect={(files) => setForm((s) => ({ ...s, files: files || [], file: (files && files[0]) || null }))}
                hint={t('account.file.mainHint')}
                key={`main-${fileKey}`}
              />
              <FileInput label={t('account.file.extra')} buttonText={t('account.file.pick')} accept=".doc,.docx,.ppt,.pptx,.pdf,.jpg,.jpeg,.png" multiple files={form.extraFiles ?? []} onSelect={(files) => setForm((s) => ({ ...s, extraFiles: files || [] }))} hint={t('account.file.extraHint')} key={`extra-${extraKey}`} />
            </div>
            {/* Previews with ability to remove before submit */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="font-medium">{t('account.file.selectedMain')}</div>
                {form.files && form.files.length ? (
                  <ul>
                    {form.files.map((f, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span className="break-all">{f.name}</span>
                        <button type="button" className="link-danger py-1.5" onClick={() => {
                          setForm((s) => {
                            const arr = Array.from(s.files || [])
                            arr.splice(idx, 1)
                            return { ...s, files: arr, file: arr[0] || null }
                          })
                        }}>{t('account.file.remove')}</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-soft">{t('account.file.none')}</div>
                )}
              </div>
              <div>
                <div className="font-medium">{t('account.file.selectedExtra')}</div>
                {form.extraFiles && form.extraFiles.length ? (
                  <ul>
                    {form.extraFiles.map((f, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <span className="break-all">{f.name}</span>
                        <button type="button" className="link-danger py-1.5" onClick={() => {
                          setForm((s) => {
                            const arr = Array.from(s.extraFiles || [])
                            arr.splice(idx, 1)
                            return { ...s, extraFiles: arr }
                          })
                        }}>{t('account.file.remove')}</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-soft">{t('account.file.none')}</div>
                )}
              </div>
            </div>
          </fieldset>
          <div className="flex items-center gap-3">
            <button disabled={!canSubmit || uploading} className="btn btn-primary">
              {uploading ? t('account.uploading') : t('common.save')}
            </button>
            {error && <span role="alert" className="text-sm text-danger">{error}</span>}
            {uploadPct !== null && (
              <div className="flex-1 h-2 bg-line rounded overflow-hidden max-w-[240px]" role="progressbar" aria-valuenow={uploadPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-ink transition-[width] duration-200" style={{ width: `${uploadPct}%` }} />
              </div>
            )}
          </div>
        </form>
        {/* The cover is made from the choices in the form */}
        <div className="hidden lg:block">
          <div className="sticky top-28">
            <Cover subject={form.subject} type={form.type} grade={form.grade} />
            <p className="mt-3 text-sm text-soft">{t('account.add.cover')}</p>
          </div>
        </div>
        </div>
      </Section>

      <Section title={t('account.list.title')} headerRight={
        <div className="grid w-full gap-3 min-[30rem]:grid-cols-2 md:w-auto">
          <label className="block">
            <span className="label">{t('account.list.search')}</span>
            <input className="field" placeholder={t('account.list.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">{t('account.list.sort')}</span>
            <select className="field" value={sort} onChange={(e) => setSort(e.target.value as any)}>
              <option value="new">{t('account.list.sortNew')}</option>
              <option value="old">{t('account.list.sortOld')}</option>
              <option value="title">{t('account.list.sortTitle')}</option>
            </select>
          </label>
        </div>
      }>
        <ul className="divide-y-2 divide-line">
          {filtered.map((m) => (
            <li key={m.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-5 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:gap-x-6">
              <Cover subject={m.subject} type={m.type} grade={m.grade} />
              <div className="min-w-0">
                <div className="text-lg font-semibold leading-snug break-words">{m.title}</div>
                <div className="mt-1 text-soft">
                  {subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}
                </div>
                {m.description && (
                  <div className="text-sm text-soft mt-1 whitespace-pre-wrap">{m.description}</div>
                )}
                {m.link && (
                  <a href={externalUrl(m.link)} target="_blank" rel="noreferrer" className="link inline-block py-1.5 text-sm">
                    {t('account.list.openLink')}
                  </a>
                )}
                {(m.fileUrl || (m.attachments || []).some((f: any) => f.is_main === 1)) && (
                  <div className="text-sm mt-1 space-y-1">
                    <div className="font-medium">{t('account.file.mainList')}</div>
                    <ul>
                      {m.fileUrl && (
                        <li>
                          <a href={serverUrl(`/api/materials/${m.id}/download`)} className="link inline-flex break-all py-1.5">{m.fileName || t('account.file.download')}</a>
                          {m.size ? <span className="text-soft"> ({t('account.file.sizeKb', { n: Math.round(m.size / 1024) })})</span> : null}
                        </li>
                      )}
                      {(m.attachments || []).filter((f: any) => f.is_main === 1).map((f: any) => (
                        <li key={f.id}>
                          <a href={serverUrl(`/api/files/${f.id}/download`)} className="link inline-flex break-all py-1.5">{f.file_name}</a>
                          {f.size ? <span className="text-soft"> ({t('account.file.sizeKb', { n: Math.round((f.size || 0) / 1024) })})</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {Array.isArray(m.attachments) && m.attachments.filter((f: any) => f.is_main !== 1).length > 0 && (
                  <div className="text-sm mt-2 space-y-1">
                    <div className="font-medium">{t('account.file.extraList')}</div>
                    <ul>
                      {m.attachments.filter((f: any) => f.is_main !== 1).map((f) => (
                        <li key={f.id} className="flex items-center gap-2">
                          <a href={serverUrl(`/api/files/${f.id}/download`)} className="link break-all py-1.5">{f.file_name}</a>
                          {f.size ? <span className="text-soft"> ({t('account.file.sizeKb', { n: Math.round((f.size || 0) / 1024) })})</span> : null}
                          <button
                            type="button"
                            className="link-danger ml-2 py-1.5"
                            title={t('account.file.deleteTitle')}
                            onClick={async () => {
                              try {
                                if (!confirm(t('account.file.confirmDelete'))) return
                                await deleteAttachment(f.id)
                                setItems((prev) => prev.map((x) => x.id === m.id ? { ...x, attachments: (x.attachments || []).filter((af) => af.id !== f.id) } : x))
                              } catch (e) {
                                alert(errorText(e, 'account.error.delete'))
                              }
                            }}
                          >{t('common.delete')}</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {/* Adding files from the list was removed; it is only available in the edit dialog. */}
              </div>
              <div className="col-start-2 flex flex-wrap items-start gap-x-5 sm:col-start-3">
                <button type="button" className="link py-2" onClick={() => { setEditTarget(m); setEditOpen(true) }}>
                  {t('common.edit')}
                </button>
                <button type="button" className="link-danger py-2" onClick={() => requestDelete(m.id)}>
                  {t('common.delete')}
                </button>
              </div>
            </li>
          ))}
          {loadError && <li role="alert" className="p-4 text-danger">{errorText(loadError.error, 'materials.loadError')}</li>}
          {!loadError && items.length === 0 && <li className="p-4 text-soft">{t('account.list.empty')}</li>}
          {!loadError && items.length > 0 && filtered.length === 0 && <li className="p-4 text-soft">{t('account.list.notFound')}</li>}
        </ul>
      </Section>

      <ConfirmDialog
        open={confirmOpen}
        title={t('account.delete.title')}
        description={t('account.delete.description')}
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (deleting) return
          setConfirmOpen(false)
          setDeletingId(null)
        }}
        loading={deleting}
      />

      {editOpen && editTarget && (
        <EditMaterialDialog
          material={editTarget}
          onClose={() => { setEditOpen(false); setEditTarget(null) }}
          onPartialSave={(updated) => setItems((prev) => prev.map((x) => x.id === updated.id ? { ...x, ...updated } : x))}
          onFilesChange={(change) => setItems((prev) => prev.map((x) => x.id === editTarget.id ? { ...x, ...change(x) } : x))}
          onSaved={(updated) => {
            setItems((prev) => prev.map((x) => x.id === updated.id ? { ...x, ...updated } : x))
            setEditOpen(false)
            setEditTarget(null)
          }}
        />
      )}
      </div>
    </>
  )
}

// Inline editors were removed; a modal edit dialog is used instead

function EditMaterialDialog({ material, onClose, onSaved, onPartialSave, onFilesChange }: { material: UserMaterial; onClose: () => void; onSaved: (m: UserMaterial) => void; onPartialSave: (m: UserMaterial) => void; onFilesChange: (change: (m: UserMaterial) => Partial<UserMaterial>) => void }) {
  const { t, errorText, subjectLabel, typeLabel } = useI18n()
  const [title, setTitle] = useState(material.title)
  const [subject, setSubject] = useState(material.subject)
  const [grade, setGrade] = useState(material.grade)
  const [typeV, setTypeV] = useState<MaterialType>(material.type)
  const [link, setLink] = useState(material.link || '')
  const [description, setDescription] = useState(material.description || '')
  // Allow selecting multiple new "main" files: first becomes main, others as attachments
  const [newMainFiles, setNewMainFiles] = useState<File[] | null>(null)
  const [extraFiles, setExtraFiles] = useState<File[] | null>(null)
  const [attachments, setAttachments] = useState<any[]>(Array.isArray(material.attachments) ? material.attachments : [])
  const [mainName, setMainName] = useState<string | undefined>(material.fileName)
  const [mainMeta, setMainMeta] = useState<{ fileUrl?: string; size?: number; mimeType?: string }>({ fileUrl: material.fileUrl, size: material.size, mimeType: material.mimeType })
  const [editUploadPct, setEditUploadPct] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  // Save and the file buttons wait for each other: Save would put a file deleted meanwhile back on the list
  const [filesBusy, setFilesBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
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
    let fieldsSaved = false
    const snapshot = (files: NonNullable<UserMaterial['attachments']>): UserMaterial => ({
      ...material,
      title,
      subject,
      grade,
      type: typeV,
      link: link || undefined,
      description: description || null,
      attachments: files,
      fileName: mainName,
      fileUrl: mainMeta.fileUrl,
      size: mainMeta.size,
      mimeType: mainMeta.mimeType,
    })
    try {
      setSaving(true)
      setSaveError(null)
      // Update fields (JSON)
      await editMaterial(material.id, { title, subject, grade, type: typeV, description, link })
      fieldsSaved = true
      // Add additional MAIN files without replacing existing one
      if (newMainFiles && newMainFiles.length) {
        setEditUploadPct(0)
        await uploadMainFiles(material.id, Array.from(newMainFiles), (p) => setEditUploadPct(p))
        // Uploaded: a retry after a later failure must not send these again
        setNewMainFiles(null)
      }
      // Upload extra files if any
      if (extraFiles && extraFiles.length) {
        setEditUploadPct(0)
        await uploadExtraFiles(material.id, Array.from(extraFiles), (p) => setEditUploadPct(p))
        setExtraFiles(null)
      }
      // Refresh minimal local snapshot + fetch updated attachments list
      let files = attachments
      try {
        files = (await getMaterialFiles(material.id)).files || []
      } catch (refreshError) {
        // Everything is saved; only the list of files stays as it was
        console.error(refreshError)
      }
      onSaved(snapshot(files))
    } catch (e) {
      console.error(e)
      setSaveError(errorText(e, 'account.error.save'))
      if (fieldsSaved) {
        // Show what did get saved
        try {
          const files = (await getMaterialFiles(material.id)).files || []
          setAttachments(files)
          onPartialSave(snapshot(files))
        } catch (refreshError) {
          console.error(refreshError)
        }
      }
    } finally {
      setSaving(false)
      setEditUploadPct(null)
    }
  }

  // These buttons act at once, so the list behind the dialog changes with them: Cancel does not bring a file back
  const removeMainFile = async () => {
    if (!confirm(t('account.file.confirmDeleteMain'))) return
    setFilesBusy(true)
    try {
      const files = (await deleteMainFile(material.id)).files || []
      const noMain = { fileUrl: undefined, size: undefined, mimeType: undefined }
      setMainName(undefined)
      setMainMeta(noMain)
      setAttachments(files)
      onFilesChange(() => ({ ...noMain, fileName: undefined, attachments: files }))
    } catch (e) {
      alert(errorText(e, 'account.error.deleteMain'))
    } finally {
      setFilesBusy(false)
    }
  }

  const removeAttachment = async (id: number) => {
    if (!confirm(t('account.file.confirmDelete'))) return
    setFilesBusy(true)
    try {
      await deleteAttachment(id)
      setAttachments((prev) => prev.filter((x: any) => x.id !== id))
      onFilesChange((m) => ({ attachments: (m.attachments || []).filter((x) => x.id !== id) }))
    } catch (e) {
      alert(errorText(e, 'account.error.delete'))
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
      alert(errorText(e, 'account.error.save'))
    } finally {
      setFilesBusy(false)
    }
  }

  return (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-ink/60 z-0" onClick={close} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('account.edit.title')} className="outline-none relative z-10 bg-white w-full max-w-3xl max-h-[90dvh] overflow-y-auto scroll-pt-20 scroll-pb-24 rounded-3xl focus-visible:shadow-none">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 pt-5 pb-3 md:px-8">
          <h3 className="text-2xl">{t('account.edit.title')}</h3>
          <CloseButton onClick={close} label={t('common.close')} disabled={busy} />
        </div>
        <form className="space-y-8 px-5 pt-3 md:px-8" onChange={() => setTouched(true)} onSubmit={submit}>
          {/* What is changed during a save would not be in it */}
          <fieldset disabled={saving} className="min-w-0">
            <h4 className="mb-4 text-lg font-bold">{t('account.section.basic')}</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="label">{t('account.field.title')}</span>
              <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">{t('account.field.linkOptional')}</span>
              <input className="field" value={link} onChange={(e) => setLink(e.target.value)} />
            </label>
            <label className="block md:col-span-2">
              <span className="label">{t('account.field.description')}</span>
              <textarea className="field min-h-28" value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">{t('account.field.subject')}</span>
              <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECTS.map((s) => <option key={s} value={s}>{subjectLabel(s)}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="label">{t('account.field.grade')}</span>
                <select className="field" value={grade} onChange={(e) => setGrade(e.target.value)}>
                  {GRADES.map((g) => <option key={g} value={g}>{t('common.grade', { n: g })}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="label">{t('account.field.type')}</span>
                <select className="field" value={typeV} onChange={(e) => setTypeV(e.target.value as MaterialType)}>
                  {TYPES.map((ty) => <option key={ty} value={ty}>{typeLabel(ty)}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className="mt-6">
            <h4 className="mb-4 text-lg font-bold">{t('account.section.files')}</h4>
            <fieldset disabled={busy} className="min-w-0 rounded-2xl p-4 mb-5 bg-sand text-sm space-y-3 disabled:opacity-60">
              <div>
                <div className="font-medium">{t('account.file.mainList')}</div>
                <ul>
                  {mainName && (
                    <li className="flex items-center gap-2 break-all">
                      <span>{mainName} <span className="text-soft">{t('account.file.current')}</span></span>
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
                    <li className="text-soft">{t('account.file.noMain')}</li>
                  )}
                </ul>
              </div>
              <div>
                <div className="font-medium">{t('account.file.extraList')}</div>
                {Array.isArray(attachments) && attachments.filter((f: any) => f.is_main !== 1).length > 0 ? (
                  <ul>
                    {attachments.filter((f: any) => f.is_main !== 1).map((f: any) => (
                      <li key={f.id} className="flex items-center gap-2">
                        <a href={serverUrl(`/api/files/${f.id}/download`)} className="link break-all py-1.5">{f.file_name}</a>
                        <button type="button" className="link py-1.5" onClick={() => makeMain(f.id)}>{t('account.file.markMain')}</button>
                        <button type="button" className="link-danger py-1.5" onClick={() => removeAttachment(f.id)}>{t('common.delete')}</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-soft">{t('account.file.noExtra')}</div>
                )}
              </div>
            </fieldset>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FileInput
                label={t('account.file.addMain')}
                buttonText={t('account.file.pick')}
                accept=".doc,.docx,.ppt,.pptx,.pdf,.jpg,.jpeg,.png"
                multiple
                files={newMainFiles ?? []}
                onSelect={(files) => setNewMainFiles(files || null)}
                hint={t('account.file.mainHint')}
              />
              <FileInput
                label={t('account.file.addExtra')}
                buttonText={t('account.file.pick')}
                accept=".doc,.docx,.ppt,.pptx,.pdf,.jpg,.jpeg,.png"
                multiple
                files={extraFiles ?? []}
                onSelect={(files) => setExtraFiles(files || null)}
                hint={t('account.file.extraHint')}
              />
            </div>
          </div>
          </fieldset>
          {/* Always in view, also when the form is longer than a phone screen */}
          <div className="sticky bottom-0 z-10 -mx-5 border-t-2 border-line bg-white px-5 py-4 md:-mx-8 md:px-8 space-y-2">
            {saveError && <div role="alert" className="text-sm text-danger">{saveError}</div>}
            <div className="flex items-center justify-end gap-2">
              <button type="button" className="btn btn-outline" disabled={busy} onClick={close}>{t('common.cancel')}</button>
              <button disabled={!canSave || busy} className="btn btn-primary">{saving ? t('common.saving') : t('common.save')}</button>
              {editUploadPct !== null && (
                <div className="h-2 bg-line rounded overflow-hidden w-40" role="progressbar" aria-valuenow={editUploadPct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-ink transition-[width] duration-200" style={{ width: `${editUploadPct}%` }} />
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
