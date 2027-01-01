import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MODULES as SITE } from './dicts'
import * as demo from './dict/demo'
import { LANG_STORAGE_KEY, PLURAL_ORDER, detectLang } from './lang'
import { I18nProvider, useI18n } from './I18nContext'
import { LanguageSwitch } from '@/components/Header'
import catalog from '../../shared/catalog.json'

// The demo build adds its own dictionary
const MODULES = { ...SITE, demo }

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('dictionaries', () => {
  for (const [area, mod] of Object.entries(MODULES)) {
    it(`${area}: en and ru have the same keys, non-empty values and the same placeholders`, () => {
      const ru = mod.ru as Record<string, string>
      const en = mod.en as Record<string, string>
      expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort())
      for (const key of Object.keys(ru)) {
        expect(ru[key].trim(), `ru ${key}`).not.toBe('')
        expect(en[key].trim(), `en ${key}`).not.toBe('')
        expect(new Set(placeholders(en[key])), `placeholders of ${key}`).toEqual(new Set(placeholders(ru[key])))
        const ruForms = ru[key].split('|').length
        const enForms = en[key].split('|').length
        if (ruForms > 1 || enForms > 1) {
          expect(ruForms, `ru plural forms of ${key}`).toBe(PLURAL_ORDER.ru.length)
          expect(enForms, `en plural forms of ${key}`).toBe(PLURAL_ORDER.en.length)
        }
      }
    })
  }

  it('no key is defined in two areas', () => {
    const seen = new Map<string, string>()
    for (const [area, mod] of Object.entries(MODULES)) {
      for (const key of Object.keys(mod.ru)) {
        expect(seen.get(key), `${key} is in ${seen.get(key)} and ${area}`).toBeUndefined()
        seen.set(key, area)
      }
    }
  })

  it('English values contain no Cyrillic', () => {
    for (const [area, mod] of Object.entries(MODULES)) {
      for (const [key, value] of Object.entries(mod.en as Record<string, string>)) {
        expect(/[\u0400-\u04FF]/.test(value), `${area} ${key}: ${value}`).toBe(false)
      }
    }
  })

  it('every subject and material type has an English label', () => {
    for (const e of [...catalog.subjects, ...catalog.types]) {
      expect(e.en.trim(), e.value).not.toBe('')
      expect(/[\u0400-\u04FF]/.test(e.en), e.en).toBe(false)
    }
  })
})

describe('no hard-coded UI text', () => {
  // UI strings live in src/i18n/dict; canonical catalog values live in shared/catalog.json.
  const sources = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  const allowed = [/^\/src\/i18n\//, /^\/src\/test\//, /\.test\.tsx?$/, /^\/src\/types\/material\.ts$/]

  it('scans the source tree', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20)
  })

  it('source files outside the dictionaries contain no Cyrillic', () => {
    const offenders: string[] = []
    for (const [file, text] of Object.entries(sources)) {
      if (allowed.some((re) => re.test(file))) continue
      text.split('\n').forEach((line, i) => {
        if (/[\u0400-\u04FF]/.test(line)) offenders.push(`${file}:${i + 1}: ${line.trim()}`)
      })
    }
    expect(offenders).toEqual([])
  })
})

function Probe() {
  const { t, tp, lang, formatNumber } = useI18n()
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="news">{t('nav.news')}</span>
      <span data-testid="grade">{t('common.grade', { n: 5 })}</span>
      <span data-testid="num">{formatNumber(12345)}</span>
      <span data-testid="plural">{tp('common.grade', 1)}</span>
    </div>
  )
}

describe('I18nProvider', () => {
  it('defaults to the browser language, then English', () => {
    expect(detectLang()).toBe('en') // jsdom reports en-US
    localStorage.setItem(LANG_STORAGE_KEY, 'ru')
    expect(detectLang()).toBe('ru')
    localStorage.setItem(LANG_STORAGE_KEY, 'de')
    expect(detectLang()).toBe('en')
  })

  it('switches language, saves the choice and updates <html lang>', async () => {
    render(
      <I18nProvider>
        <LanguageSwitch />
        <Probe />
      </I18nProvider>
    )
    expect(screen.getByTestId('news')).toHaveTextContent('News')
    expect(screen.getByTestId('grade')).toHaveTextContent('Grade 5')
    expect(screen.getByTestId('num')).toHaveTextContent('12,345')
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'RU' }))
    expect(screen.getByTestId('news')).toHaveTextContent('Новости')
    expect(screen.getByTestId('grade')).toHaveTextContent('5 класс')
    expect(screen.getByTestId('num').textContent?.replace(/\s/g, ' ')).toBe('12 345')
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('ru')
    expect(document.documentElement.lang).toBe('ru')
    expect(screen.getByRole('button', { name: 'RU' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('translates API error codes and falls back for generic ones', () => {
    let ctx!: ReturnType<typeof useI18n>
    function Grab() {
      ctx = useI18n()
      return null
    }
    render(
      <I18nProvider initialLang="ru">
        <Grab />
      </I18nProvider>
    )
    const axiosError = (status: number, data: unknown) =>
      Object.assign(new Error('x'), { isAxiosError: true, response: { status, data } })
    expect(ctx.errorText(axiosError(401, { code: 'invalid_credentials' }), 'errors.generic')).toBe('Неверный email или пароль')
    expect(ctx.errorText(axiosError(400, { code: 'password_too_short', min: 6 }), 'errors.generic')).toMatch(/минимум 6/)
    expect(ctx.errorText(axiosError(500, { code: 'server_error' }), 'errors.email_in_use')).toBe('Этот email уже зарегистрирован')
    expect(ctx.errorText(Object.assign(new Error('net'), { isAxiosError: true }), 'errors.generic')).toMatch(/Сервер недоступен/)
    expect(ctx.errorText(new Error('boom'), 'errors.generic')).toBe('Что-то пошло не так. Попробуйте ещё раз.')
    act(() => ctx.setLang('en'))
    expect(ctx.errorText(axiosError(401, { code: 'invalid_credentials' }), 'errors.generic')).toBe('Wrong email or password')
  })
})
