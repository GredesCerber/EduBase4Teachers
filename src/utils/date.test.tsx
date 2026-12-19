import { describe, expect, it } from 'vitest'
import { formatDateTime } from './date'

describe('formatDateTime', () => {
  it('formats ISO and SQLite timestamps the same way', () => {
    expect(formatDateTime('2026-12-19T12:57:58.021Z')).toBe(formatDateTime('2026-12-19 12:57:58'))
    expect(formatDateTime('2026-12-19T12:57:58.021Z')).toMatch(/19\.12\.2026/)
  })
  it('returns empty or original text for missing or invalid values', () => {
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime('not a date')).toBe('not a date')
  })
})
