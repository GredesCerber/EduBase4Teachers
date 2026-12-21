export const LANGS = ['en', 'ru'] as const
export type Lang = (typeof LANGS)[number]

export const LANG_STORAGE_KEY = 'lang'

/** BCP 47 locale used for dates and numbers. */
export const LOCALES: Record<Lang, string> = { en: 'en-US', ru: 'ru-RU' }

/** Order of the `|`-separated plural forms in dictionary values, per language. */
export const PLURAL_ORDER: Record<Lang, Intl.LDMLPluralRule[]> = {
  en: ['one', 'other'],
  ru: ['one', 'few', 'many'],
}

function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v)
}

/** Saved choice first, then the browser language, otherwise English. */
export function detectLang(): Lang {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_STORAGE_KEY) : null
    if (isLang(saved)) return saved
  } catch {
    // storage may be unavailable (privacy mode); fall through to the browser language
  }
  const prefs = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language] : []
  for (const p of prefs) {
    const base = String(p || '').toLowerCase().split('-')[0]
    if (isLang(base)) return base
  }
  return 'en'
}
