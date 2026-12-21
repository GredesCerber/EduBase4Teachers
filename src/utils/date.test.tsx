import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime } from './date'

describe('formatDateTime', () => {
  it('formats ISO and SQLite timestamps the same way', () => {
    expect(formatDateTime('2026-12-19T12:57:58.021Z')).toBe(formatDateTime('2026-12-19 12:57:58'))
    expect(formatDateTime('2026-12-19T12:57:58.021Z')).toMatch(/19\.12\.2026/)
  })
  it('uses the requested locale', () => {
    expect(formatDateTime('2026-12-19 12:57:58', 'en-US')).toMatch(/12\/19\/2026/)
    expect(formatDate('2026-12-19 12:57:58', 'en-US')).toBe('12/19/2026')
    expect(formatDate('2026-12-19 12:57:58', 'ru-RU')).toBe('19.12.2026')
  })
  it('returns empty or original text for missing or invalid values', () => {
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime('not a date')).toBe('not a date')
  })
})
