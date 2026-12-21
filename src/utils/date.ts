// Parse a server timestamp. Accepts ISO strings and SQLite `YYYY-MM-DD HH:MM:SS` (UTC).
function parseServerDate(value: string): Date | null {
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Date and time in the given locale (e.g. 'en-US', 'ru-RU'); invalid input is returned unchanged. */
export function formatDateTime(value: string | null | undefined, locale = 'ru-RU'): string {
  if (!value) return ''
  const d = parseServerDate(value)
  if (!d) return value
  return d.toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Date only, in the given locale; invalid input is returned unchanged. */
export function formatDate(value: string | null | undefined, locale = 'ru-RU'): string {
  if (!value) return ''
  const d = parseServerDate(value)
  if (!d) return value
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
}
