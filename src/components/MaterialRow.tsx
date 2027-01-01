import Cover from '@/components/Cover'
import StarButton from '@/components/StarButton'
import { useI18n } from '@/i18n/I18nContext'
import type { UserMaterial } from '@/types/material'
import { fileKind, materialFiles } from '@/utils/material'

type Props = {
  material: UserMaterial
  onOpen: () => void
  star: React.ComponentProps<typeof StarButton>
}

/** A material as a line of the catalogue: small cover, title, facts and the main file. */
export default function MaterialRow({ material: m, onOpen, star }: Props) {
  const { t, tp, subjectLabel, typeLabel } = useI18n()
  const files = materialFiles(m)
  const file = files[0]
  return (
    <article className="lift relative grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[5.25rem_minmax(0,1fr)_auto] sm:gap-x-6">
      <Cover subject={m.subject} type={m.type} grade={m.grade} className="max-sm:row-span-2" />
      <div className="min-w-0">
        <h3 className="break-words text-lg leading-snug md:text-xl">
          {/* The title is the button; its area covers the whole row */}
          <button type="button" className="text-left decoration-2 underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline" onClick={onOpen}>{m.title}</button>
        </h3>
        <p className="mt-1 text-[15px] font-medium">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}</p>
        {m.description && <p className="mt-1.5 line-clamp-2 max-w-[65ch] break-words text-soft">{m.description}</p>}
        <p className="mt-1.5 text-sm text-soft">{m.authorName && `${m.authorName}, `}{tp('materials.viewsCount', m.views ?? 0)}</p>
      </div>
      <div className="relative z-10 flex items-center gap-2 justify-self-start max-sm:col-start-2 max-sm:mt-1 max-sm:w-full max-sm:justify-between sm:self-center">
        {file ? (
          <a href={file.downloadUrl} className="link py-2.5 font-semibold" aria-label={file.name ? t('materials.downloadFile', { name: file.name }) : undefined}>
            {t('materials.downloadKind', { kind: fileKind(file.name) }).trim()}
            {files.length > 1 && ` +${files.length - 1}`}
          </a>
        ) : <span />}
        <StarButton {...star} />
      </div>
    </article>
  )
}
