import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Node 25+ ships its own experimental `localStorage`, which can shadow jsdom's and be unusable
// without --localstorage-file. Tests get a plain in-memory Storage so they behave the same on Node 22 and 26.
function createMemoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => (data.has(k) ? (data.get(k) as string) : null),
    key: (i) => Array.from(data.keys())[i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}
Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true, writable: true })
Object.defineProperty(window, 'localStorage', { value: globalThis.localStorage, configurable: true, writable: true })

afterEach(() => {
  cleanup()
  localStorage.clear()
})
