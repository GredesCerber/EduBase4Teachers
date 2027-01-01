import type { CSSProperties } from 'react'
import catalog from '../../shared/catalog.json'
import { ART } from '@/covers/art'
import { useI18n } from '@/i18n/I18nContext'

const ART_BY_SUBJECT = new Map(catalog.subjects.map((s) => [s.value, s.art]))

const artOf = (subject: string) => ART[ART_BY_SUBJECT.get(subject) ?? 'other'] ?? ART.other

/** Colours of a subject as CSS variables, for its cover and its filter chip. */
export function subjectColors(subject: string): CSSProperties {
  const [bg, ink, a, b, c] = artOf(subject).colors
  return { '--cover': bg, '--cover-ink': ink, '--a': a, '--b': b, '--c': c } as CSSProperties
}

type Props = {
  subject: string
  type?: string
  grade?: string
  className?: string
}

/**
 * Textbook cover drawn from the subject, type and grade of a material.
 * Hidden from screen readers: the same facts stand next to it as text.
 */
export default function Cover({ subject, type, grade, className = '' }: Props) {
  const { subjectLabel, typeLabel } = useI18n()
  return (
    <span className={`cover ${className}`} style={subjectColors(subject)} aria-hidden="true">
      <span className="cover-page">
        <span className="cover-subject">{subject && subjectLabel(subject)}</span>
        <svg className="cover-art" viewBox="0 0 300 330">{artOf(subject).drawing}</svg>
        <span className="cover-foot">
          <span className="cover-type">{type && typeLabel(type)}</span>
          <span className="cover-grade">{grade}</span>
        </span>
      </span>
    </span>
  )
}
