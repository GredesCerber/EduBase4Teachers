import catalog from '../../shared/catalog.json'
import type { Lang } from './lang'

// Subjects and material types are stored as canonical values (Russian labels) in the database
// and sent to the API as-is; only their display labels depend on the UI language.
type Entry = { value: string; en: string; kk: string }

const SUBJECTS = new Map((catalog.subjects as Entry[]).map((s) => [s.value, s]))
const TYPES = new Map((catalog.types as Entry[]).map((t) => [t.value, t]))

/** A value that is not in the catalogue is shown as it is. */
const labelOf = (entries: Map<string, Entry>, value: string, lang: Lang) => (lang === 'ru' ? value : entries.get(value)?.[lang] ?? value)

export const SUBJECT_VALUES: string[] = (catalog.subjects as Entry[]).map((s) => s.value)
export const TYPE_VALUES: string[] = (catalog.types as Entry[]).map((t) => t.value)

export function subjectLabel(value: string, lang: Lang): string {
  return labelOf(SUBJECTS, value, lang)
}

export function typeLabel(value: string, lang: Lang): string {
  return labelOf(TYPES, value, lang)
}

/** Canonical value of a material type: code cannot hold the Russian values themselves. */
export function typeByEnglishLabel(en: string): string | undefined {
  return (catalog.types as Entry[]).find((t) => t.en === en)?.value
}
