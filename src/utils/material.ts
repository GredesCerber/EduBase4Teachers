import type { UserMaterial } from '@/types/material'
import { serverUrl } from '@/api/axios'

/** A material as the API sends it, in the shape the pages use. */
export function toMaterial(m: any): UserMaterial {
  return {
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
    attachments: Array.isArray(m.attachments) ? m.attachments : [],
  }
}

export type MaterialFile = {
  key: string
  /** Empty when the server does not know it. */
  name: string
  downloadUrl: string
  /** Where a browser can show the file; empty for the types it cannot show. */
  previewUrl?: string
  mimeType: string
  main: boolean
}

const canPreview = (mime: string) => mime.startsWith('image/') || mime === 'application/pdf'

/** Every file of a material, the main ones first. */
export function materialFiles(m: UserMaterial): MaterialFile[] {
  const own: MaterialFile[] = m.fileUrl
    ? [{
        key: 'main',
        name: m.fileName ?? '',
        downloadUrl: serverUrl(`/api/materials/${m.id}/download`),
        previewUrl: canPreview(m.mimeType ?? '') ? serverUrl(m.fileUrl) : undefined,
        mimeType: m.mimeType ?? '',
        main: true,
      }]
    : []
  const attached = (m.attachments ?? []).map((f) => ({
    key: String(f.id),
    name: f.file_name,
    downloadUrl: serverUrl(`/api/files/${f.id}/download`),
    previewUrl: f.file_url && canPreview(f.mime_type ?? '') ? serverUrl(f.file_url) : undefined,
    mimeType: f.mime_type ?? '',
    main: f.is_main === 1,
  }))
  return [...own, ...attached.filter((f) => f.main), ...attached.filter((f) => !f.main)]
}

/** "PDF" for "plan.pdf"; empty when the name has no usual extension. */
export function fileKind(name: string): string {
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1]
  return ext ? ext.toUpperCase() : ''
}
