/** Language codes (ISO 639-1): Kazakh is `kk`, and the switch calls it KZ. */
export const LANGS = ['en', 'ru', 'kk'] as const
export type Lang = (typeof LANGS)[number]

/** What the language switch shows. */
export const LANG_LABELS: Record<Lang, string> = { en: 'EN', ru: 'RU', kk: 'KZ' }

export const LANG_STORAGE_KEY = 'lang'

/**
 * BCP 47 locale used for dates and numbers. Chromium has no Kazakh data and would fall back to the language of the
 * browser; the Russian of Kazakhstan writes both the same way (31.12.2026, 12 345).
 */
export const LOCALES: Record<Lang, string> = { en: 'en-US', ru: 'ru-RU', kk: 'ru-KZ' }

/** Order of the `|`-separated plural forms in dictionary values, per language. */
export const PLURAL_ORDER: Record<Lang, Intl.LDMLPluralRule[]> = {
  en: ['one', 'other'],
  ru: ['one', 'few', 'many'],
  // A noun keeps its form after a number
  kk: ['other'],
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
