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

/** A material of the catalogue: its cover, title, author and the main file. */
export default function MaterialCard({ material: m, onOpen, star }: Props) {
  const { t, tp, subjectLabel, typeLabel } = useI18n()
  const files = materialFiles(m)
  const file = files[0]
  return (
    <article className="lift relative flex h-full flex-col">
      {/* The title is the button; its area covers the picture, so the card has one stop for the keyboard */}
      <div className="flex flex-1 flex-col">
        <Cover subject={m.subject} type={m.type} grade={m.grade} />
        <h3 className="mt-3.5 text-base leading-snug md:text-[17px] font-semibold tracking-[-0.01em] break-words">
          <button type="button" className="text-left after:absolute after:inset-0 after:content-[''] hover:underline decoration-2 underline-offset-4" onClick={onOpen}>{m.title}</button>
        </h3>
        <p className="sr-only">{subjectLabel(m.subject)} · {t('common.grade', { n: m.grade })} · {typeLabel(m.type)}</p>
        <p className="mt-1.5 text-sm text-soft">
          {m.authorName && <span className="break-words">{m.authorName}<br /></span>}
          {tp('materials.viewsCount', m.views ?? 0)}
        </p>
      </div>
      <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2 self-stretch">
        {file ? (
          <a href={file.downloadUrl} className="link py-2.5 text-sm font-semibold" aria-label={file.name ? t('materials.downloadFile', { name: file.name }) : undefined}>
            {t('materials.downloadKind', { kind: fileKind(file.name) }).trim()}
            {files.length > 1 && ` +${files.length - 1}`}
          </a>
        ) : <span />}
        <StarButton {...star} className="-mr-2.5" />
      </div>
    </article>
  )
}
