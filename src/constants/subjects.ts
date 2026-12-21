import { SUBJECT_VALUES } from '@/i18n/catalog'

// Kazakhstan school subjects. Values are canonical (Russian) and come from shared/catalog.json;
// show them with subjectLabel() from '@/i18n/catalog'.
export const SUBJECTS_KZ: string[] = SUBJECT_VALUES

export const GRADES_KZ = Array.from({ length: 11 }, (_, i) => String(i + 1))
