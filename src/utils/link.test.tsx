import { describe, expect, it } from 'vitest'
import { externalUrl } from '@/utils/link'

describe('externalUrl', () => {
  it('opens an address without a scheme on its own site, not inside the app', () => {
    expect(externalUrl('www.example.com/doc')).toBe('https://www.example.com/doc')
    expect(externalUrl(' example.com:8080/a ')).toBe('https://example.com:8080/a')
    expect(externalUrl('localhost:8080/a')).toBe('https://localhost:8080/a')
    expect(externalUrl('//example.com')).toBe('https://example.com')
  })

  it('keeps full addresses as they are', () => {
    for (const url of ['https://example.com/a?b=c', 'http://example.com', 'HTTPS://EXAMPLE.COM', 'mailto:a@example.com', 'tel:87770000000']) {
      expect(externalUrl(url)).toBe(url)
    }
  })
})
