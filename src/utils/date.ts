// Format a server timestamp for display. Accepts ISO strings and SQLite `YYYY-MM-DD HH:MM:SS` (UTC).
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return ''
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
