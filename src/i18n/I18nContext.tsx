import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { DICTS, type TKey } from './dicts'
import { LANG_STORAGE_KEY, LOCALES, PLURAL_ORDER, detectLang, type Lang } from './lang'
import { subjectLabel, typeLabel } from './catalog'
import { formatDate, formatDateTime } from '@/utils/date'

type Vars = Record<string, string | number>

export type I18nCtx = {
  lang: Lang
  locale: string
  setLang: (l: Lang) => void
  /** Translate a key; `{name}` placeholders are filled from `vars`. */
  t: (key: TKey, vars?: Vars) => string
  /** Plural form for `count` (value forms separated by '|'); `{n}` is the formatted count. */
  tp: (key: TKey, count: number, vars?: Vars) => string
  /** User-facing text for a failed API call: translated server error code, or the fallback key. */
  errorText: (e: unknown, fallback: TKey) => string
  formatNumber: (n: number) => string
  formatDate: (value: string | null | undefined) => string
  formatDateTime: (value: string | null | undefined) => string
  subjectLabel: (value: string) => string
  typeLabel: (value: string) => string
}

const Ctx = createContext<I18nCtx | null>(null)

// Codes that say nothing useful to a user: the call site's own fallback text is better.
const GENERIC_CODES = new Set(['server_error', 'not_found', 'invalid_id', 'upload_error', 'invalid_file_path'])

function fill(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

export function I18nProvider({ children, initialLang }: { children: React.ReactNode; initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(() => initialLang ?? detectLang())

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(LANG_STORAGE_KEY, l)
    } catch {
      // ignore: the choice just will not persist
    }
  }, [])

  const value = useMemo<I18nCtx>(() => {
    const dict = DICTS[lang]
    const locale = LOCALES[lang]
    const numberFormat = new Intl.NumberFormat(locale)
    const pluralRules = new Intl.PluralRules(locale)
    const t = (key: TKey, vars?: Vars) => fill(dict[key] ?? key, vars)
    const tp = (key: TKey, count: number, vars?: Vars) => {
      const forms = (dict[key] ?? key).split('|')
      const idx = PLURAL_ORDER[lang].indexOf(pluralRules.select(count))
      const form = forms[idx >= 0 && idx < forms.length ? idx : forms.length - 1]
      return fill(form, { n: numberFormat.format(count), ...vars })
    }
    const errorText = (e: unknown, fallback: TKey) => {
      if (isAxiosError(e)) {
        if (!e.response) return t('errors.network')
        const data = (e.response.data ?? {}) as { code?: unknown; min?: unknown }
        const code = typeof data.code === 'string' ? data.code : ''
        const key = `errors.${code}` as TKey
        if (code && !GENERIC_CODES.has(code) && key in dict) {
          return t(key, typeof data.min === 'number' ? { min: data.min } : undefined)
        }
      }
      return t(fallback)
    }
    return {
      lang,
      locale,
      setLang,
      t,
      tp,
      errorText,
      formatNumber: (n) => numberFormat.format(n),
      formatDate: (v) => formatDate(v, locale),
      formatDateTime: (v) => formatDateTime(v, locale),
      subjectLabel: (v) => subjectLabel(v, lang),
      typeLabel: (v) => typeLabel(v, lang),
    }
  }, [lang, setLang])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}
