import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MODULES as SITE } from './dicts'
import * as demo from './dict/demo'
import { LANGS, LANG_STORAGE_KEY, PLURAL_ORDER, detectLang } from './lang'
import { I18nProvider, useI18n } from './I18nContext'
import { LanguageSwitch } from '@/components/Header'
import catalog from '../../shared/catalog.json'

// The demo build adds its own dictionary
const MODULES = { ...SITE, demo }

// Words that Kazakh shares with Russian
const SAME_IN_KAZAKH = ['EduBase4Teachers', 'Форум', 'Автор', 'Админ', 'Email', '{n} КБ', 'Автор: {name} (id {id})']

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('dictionaries', () => {
  for (const [area, mod] of Object.entries(MODULES)) {
    it(`${area}: every language has the same keys, non-empty values, placeholders and its plural forms`, () => {
      const ru = mod.ru as Record<string, string>
      for (const lang of LANGS) {
        const dict = mod[lang] as Record<string, string>
        expect(Object.keys(dict).sort(), lang).toEqual(Object.keys(ru).sort())
        for (const key of Object.keys(ru)) {
          expect(dict[key].trim(), `${lang} ${key}`).not.toBe('')
          expect(new Set(placeholders(dict[key])), `${lang} placeholders of ${key}`).toEqual(new Set(placeholders(ru[key])))
          const forms = ru[key].includes('|') ? PLURAL_ORDER[lang].length : 1
          expect(dict[key].split('|').length, `${lang} plural forms of ${key}`).toBe(forms)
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

  it('every subject and material type has an English and a Kazakh label', () => {
    for (const e of [...catalog.subjects, ...catalog.types]) {
      expect(e.en.trim(), e.value).not.toBe('')
      expect(/[\u0400-\u04FF]/.test(e.en), e.en).toBe(false)
      expect(e.kk.trim(), e.value).not.toBe('')
    }
    for (const entries of [catalog.subjects, catalog.types]) expect(new Set(entries.map((e) => e.kk)).size).toBe(entries.length)
  })

  it('Kazakh values are not left in Russian', () => {
    for (const [area, mod] of Object.entries(MODULES)) {
      for (const [key, value] of Object.entries(mod.kk as Record<string, string>)) {
        const ru = (mod.ru as Record<string, string>)[key]
        if (value === ru) expect(SAME_IN_KAZAKH, `${area} ${key}: ${value}`).toContain(value)
      }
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

  it('speaks Kazakh: KZ in the switch, kk in the page, the catalogue and the counts', async () => {
    let ctx!: ReturnType<typeof useI18n>
    function Grab() {
      ctx = useI18n()
      return null
    }
    render(
      <I18nProvider>
        <LanguageSwitch />
        <Grab />
      </I18nProvider>
    )
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['EN', 'RU', 'KZ'])
    await userEvent.click(screen.getByRole('button', { name: 'KZ' }))
    expect(document.documentElement.lang).toBe('kk')
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('kk')
    expect(detectLang()).toBe('kk')
    expect(ctx.t('nav.news')).toBe('Жаңалықтар')
    expect(ctx.subjectLabel('Русский язык')).toBe('Орыс тілі')
    expect(ctx.typeLabel('СОР')).toBe('БЖБ')
    expect(ctx.subjectLabel('not in the catalogue')).toBe('not in the catalogue')
    expect(ctx.formatDate('2026-12-31T10:00:00Z')).toBe('31.12.2026')
    expect(ctx.formatNumber(12345).replace(/\s/g, ' ')).toBe('12 345')
    for (const n of [1, 3, 18]) expect(ctx.tp('materials.found', n)).toBe(`${n} материал табылды`)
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
