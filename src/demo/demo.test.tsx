import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import App from '@/App'
import { api, createMaterial, getMaterials } from '@/api/axios'
import { AuthProvider } from '@/auth/AuthContext'
import { I18nProvider } from '@/i18n/I18nContext'
import { LANGS, detectLang, type Lang } from '@/i18n/lang'
import content from '../../shared/demo.json'
import catalog from '../../shared/catalog.json'
import { demoAdapter } from './adapter'
import { createDemoApi, type DemoApi, type DemoRequest } from './api'
import { initialState } from './data'
import DemoBar from './DemoBar'
import DemoSite from './DemoSite'
import { serveDownloads } from './downloads'
import { DEMO_UNSAVED_EVENT, type DemoStore } from './store'

const original = { adapter: api.defaults.adapter, baseURL: api.defaults.baseURL }
let store: DemoStore
let demo: DemoApi
let lang: Lang | undefined
let saved: string[][]

beforeEach(() => {
  lang = 'en'
  saved = []
  store = { state: initialState(), uploads: new Map(), run: (request) => request(), save: async (keys = []) => void saved.push(keys), clear: async () => {} }
  demo = createDemoApi(store, () => lang ?? detectLang())
  URL.createObjectURL = vi.fn(() => `blob:http://localhost/${Math.random()}`)
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  api.defaults.adapter = original.adapter
  api.defaults.baseURL = original.baseURL
})

const call = (method: string, path: string, rest: Partial<DemoRequest> = {}) => demo.handle({ method, path, ...rest })
const signIn = async (email = content.users[0].email) => (await call('POST', '/auth/login', { body: { email, password: 'demo1234' } })).data.token as string
const png = (name = 'plan.png') => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/png' })
const form = (fields: Record<string, string | File | File[]>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) for (const v of [value].flat()) data.append(key, v)
  return data
}
const plan = { title: 'My plan', subject: catalog.subjects[0].value, grade: '7', type: catalog.types[0].value }
const titles = (res: { data: any }) => res.data.materials.map((m: any) => m.title)

describe('demo content', () => {
  it('uses only subjects and types of the catalogue', () => {
    for (const m of content.materials) {
      expect(catalog.subjects.map((s) => s.value)).toContain(m.subject)
      expect(catalog.types.map((t) => t.value)).toContain(m.type)
    }
  })

  it('has a file for every material in both languages', async () => {
    for (const l of LANGS) {
      lang = l
      const { data } = await call('GET', '/materials', { params: { limit: 100 } })
      expect(data.materials).toHaveLength(content.materials.length)
      for (const m of data.materials) {
        expect(m.file_url, m.title).toMatch(/demo-files/)
        expect(m.size, m.title).toBeGreaterThan(1000)
      }
    }
  })

  it('English content has no Russian text', () => {
    // Kazakh letters are the subject of one of the materials
    const english: string[] = []
    const walk = (v: unknown, key = '') => {
      if (key === 'en') english.push(...[v].flat().map(String))
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k))
    }
    walk(content)
    expect(english.length).toBeGreaterThan(50)
    const handwriting = content.materials.find((m) => m.grade === '4')!
    const cards = content.materials.find((m) => m.title.en.startsWith('Hard and soft sign'))!
    const allowed = new Set([handwriting.title.en, ...handwriting.sheet.en, ...cards.sheet.en])
    expect(english.filter((s) => /[\u0400-\u04FF]/.test(s) && !allowed.has(s))).toEqual([])
  })

  it('news lead to pages of the demo', async () => {
    const { data } = await call('GET', '/news/inform')
    expect(data.items.length).toBeGreaterThan(0)
    for (const n of data.items) expect(n.url).toMatch(/^\/(materials|experience)/)
  })
})

describe('demo API', () => {
  it('searches by the beginning of words and filters', async () => {
    expect(titles(await call('GET', '/materials', { params: { q: 'QUADR les' } }))).toEqual(['Quadratic equations: lesson notes'])
    expect(titles(await call('GET', '/materials', { params: { q: 'uadratic' } }))).toEqual([])
    const grade8 = await call('GET', '/materials', { params: { grade: '8' } })
    expect(grade8.data.materials.map((m: any) => m.grade)).toEqual(['8', '8', '8'])
    const popular = await call('GET', '/materials', { params: { sort: 'popular', limit: 2, offset: 1 } })
    expect(popular.data.materials).toHaveLength(2)
  })

  it('answers in the language of the interface', async () => {
    lang = 'ru'
    const ru = content.materials[0].title.ru
    expect(titles(await call('GET', '/materials', { params: { q: ru } }))).toEqual([ru])
  })

  it('asks for a sign-in and refuses a wrong password', async () => {
    expect(await call('GET', '/materials/mine')).toEqual({ status: 401, data: { code: 'unauthorized' } })
    expect(await call('GET', '/auth/me', { token: 'eyJ.other.site' })).toMatchObject({ status: 401 })
    expect(await call('POST', '/auth/login', { body: { email: content.users[0].email, password: 'demo' } })).toEqual({ status: 401, data: { code: 'invalid_credentials' } })
  })

  it('keeps no password of a new account as text', async () => {
    const body = { name: 'Nina', email: ' Nina@Example.com ', password: 'my real one' }
    expect((await call('POST', '/auth/register', { body })).status).toBe(201)
    expect(JSON.stringify(store.state)).not.toContain('my real one')
    expect((await call('POST', '/auth/register', { body })).data.code).toBe('email_in_use')
    expect((await call('POST', '/auth/login', { body: { email: 'nina@example.com', password: 'my real one' } })).status).toBe(200)
    expect((await call('POST', '/auth/login', { body: { email: 'nina@example.com', password: 'demo1234' } })).status).toBe(401)
  })

  it('adds, edits and deletes a material with its files', async () => {
    const token = await signIn()
    const bad = async (fields: Record<string, string | File>) => (await call('POST', '/materials', { token, body: form({ ...plan, ...fields }) })).data.code
    expect(await bad({})).toBe('main_file_required')
    expect(await bad({ title: ' ', file: png() })).toBe('missing_fields')
    expect(await bad({ subject: 'Magic', file: png() })).toBe('invalid_subject')
    expect(await bad({ file: new File(['<script>'], 'a.html', { type: 'text/html' }) })).toBe('unsupported_file_type')
    expect(await bad({ file: new File([], 'a.png', { type: 'image/png' }) })).toBe('empty_file')
    expect(store.uploads.size).toBe(0)

    const { data } = await call('POST', '/materials', { token, body: form({ ...plan, file: [png('a.png'), png('b.png')] }) })
    const { id } = data.material
    expect(store.uploads.size).toBe(2)
    expect(saved[saved.length - 1]).toHaveLength(2)
    const mine = (await call('GET', '/materials/mine', { token })).data.materials.find((m: any) => m.id === id)
    expect(mine).toMatchObject({ title: 'My plan', file_name: 'a.png', attachments: [{ file_name: 'b.png', is_main: 1 }] })

    const other = await signIn(content.users[1].email)
    expect((await call('PUT', `/materials/${id}`, { token: other, body: { title: 'Mine now' } })).status).toBe(403)
    expect((await call('DELETE', `/materials/${id}`, { token: other })).status).toBe(403)

    expect((await call('DELETE', `/materials/${id}/main`, { token })).status).toBe(200)
    expect((await call('DELETE', `/files/${mine.attachments[0].id}`, { token })).data.code).toBe('last_file')
    expect((await call('DELETE', `/materials/${id}`, { token })).status).toBe(200)
    expect(store.uploads.size).toBe(0)
    expect((await call('POST', `/materials/${id}/view`)).status).toBe(404)
  })

  it('saving a form unchanged keeps both languages of a made-up material', async () => {
    const token = await signIn()
    const [m] = (await call('GET', '/materials/mine', { token })).data.materials
    await call('PUT', `/materials/${m.id}`, { token, body: { title: m.title, description: 'New text' } })
    lang = 'ru'
    const after = (await call('GET', '/materials/mine', { token })).data.materials.find((x: any) => x.id === m.id)
    expect(after.title).not.toBe(m.title)
    expect(after.description).toBe('New text')
  })

  it('keeps favorites for each account', async () => {
    const token = await signIn()
    const all = (await call('GET', '/materials', { params: { limit: 100 } })).data.materials
    const before = (await call('GET', '/materials/favorites', { token })).data.materials.map((m: any) => m.id)
    const fresh = all.find((m: any) => !before.includes(m.id))
    await call('POST', `/materials/${fresh.id}/favorite`, { token })
    await call('POST', `/materials/${fresh.id}/favorite`, { token })
    expect((await call('GET', '/materials/favorites', { token })).data.materials).toHaveLength(before.length + 1)
    await call('DELETE', `/materials/${fresh.id}/favorite`, { token })
    expect((await call('GET', '/materials/favorites', { token })).data.materials).toHaveLength(before.length)
  })

  it('runs the forum: thread, message, reactions, deletion', async () => {
    const token = await signIn()
    expect((await call('POST', '/forum/threads', { token, body: { title: 'ab' } })).data.code).toBe('title_too_short')
    const { id } = (await call('POST', '/forum/threads', { token, body: { title: 'A new question' } })).data.thread
    expect((await call('GET', '/forum/threads', { params: { q: 'NEW quest' } })).data.threads).toHaveLength(1)
    expect((await call('POST', `/forum/threads/${id}/posts`, { token, body: form({ content: ' ' }) })).data.code).toBe('empty_message')
    const { postId } = (await call('POST', `/forum/threads/${id}/posts`, { token, body: form({ content: 'Hello', files: png() }) })).data
    await call('POST', `/forum/posts/${postId}/react`, { token, body: { type: 'like' } })
    const { reactions } = (await call('POST', `/forum/posts/${postId}/react`, { token, body: { type: 'dislike' } })).data
    expect(reactions).toMatchObject({ likes: 0, dislikes: 1 })
    expect((await call('POST', `/forum/threads/${id}/like`, { token })).data).toEqual({ likes_count: 1, my_like: true })
    const thread = (await call('GET', `/forum/threads/${id}`, { token })).data
    expect(thread).toMatchObject({ thread: { posts_count: 1, my_like: true }, posts: [{ content: 'Hello', files: [{ file_name: 'plan.png' }] }], has_more: false })
    const other = await signIn(content.users[1].email)
    expect((await call('DELETE', `/forum/posts/${postId}`, { token: other })).status).toBe(403)
    expect((await call('DELETE', `/forum/posts/${postId}`, { token })).status).toBe(200)
    expect((await call('DELETE', `/forum/threads/${id}`, { token })).status).toBe(403)
  })
})

describe('demo site', () => {
  const connect = () => {
    api.defaults.baseURL = '/api'
    api.defaults.adapter = demoAdapter(demo, 0)
  }

  it('serves the ordinary API client, with upload progress and errors', async () => {
    connect()
    localStorage.setItem('token', await signIn())
    const progress: number[] = []
    await createMaterial({ ...plan, file: png() }, (p) => progress.push(p))
    expect(progress[progress.length - 1]).toBe(100)
    expect((await getMaterials({ q: 'my plan' })).materials).toHaveLength(1)
    await expect(api.post('/forum/threads', { title: '' })).rejects.toMatchObject({ response: { status: 400, data: { code: 'title_too_short' } } })
  })

  it('a click on a download link saves the file and counts it', async () => {
    const [m] = (await call('GET', '/materials', { params: { q: 'newton' } })).data.materials
    const downloads: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })
    const stop = serveDownloads(demo)
    const address = `/api/materials/${m.id}/download`
    render(<a href={address}><b>Download</b></a>)
    const link = screen.getByRole('link')
    // The menu of the link takes the address of the file itself
    fireEvent.contextMenu(link)
    expect(link.getAttribute('href')).toMatch(/demo-files.*02\.pdf/)
    await waitFor(() => expect(link).toHaveAttribute('href', address))
    await userEvent.click(screen.getByText('Download'))
    stop()
    expect(click).toHaveBeenCalledTimes(1)
    expect(downloads).toEqual(['newtons-laws.pdf'])
    expect((await call('GET', '/materials', { params: { q: 'newton' } })).data.materials[0].downloads).toBe(m.downloads + 1)
  })

  const renderSite = (route: string, onReset = vi.fn()) => {
    connect()
    // The content follows the language of the interface
    lang = undefined
    localStorage.setItem('lang', 'en')
    window.scrollTo = vi.fn()
    render(
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <I18nProvider><DemoSite onReset={onReset} /></I18nProvider>
        </AuthProvider>
      </MemoryRouter>
    )
    return onReset
  }

  it('signs in with one click, returns to the page, changes the language of the content and resets', async () => {
    const onReset = renderSite('/account/saved')
    const bar = await screen.findByRole('complementary', { name: 'About the demo' })
    expect(bar).toHaveTextContent('made up')
    await screen.findByLabelText('Email', undefined, { timeout: 4000 })
    await userEvent.click(within(bar).getByRole('button', { name: 'Sign in as Aigerim S.' }))
    expect(await screen.findByText("Newton's laws through examples", undefined, { timeout: 4000 })).toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: /Sign in/ })).not.toBeInTheDocument()

    await act(async () => screen.getByRole('button', { name: 'RU' }).click())
    expect(await screen.findByText(content.materials[1].title.ru)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent(content.users[0].name.ru))
    await userEvent.click(within(bar).getAllByRole('button')[0])
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('returns to the page also when the sign-in page opens after the click', async () => {
    connect()
    lang = undefined
    localStorage.setItem('lang', 'en')
    let go: (to: string) => void = () => {}
    const Go = () => {
      go = useNavigate()
      return <p>{useLocation().pathname}</p>
    }
    render(
      <MemoryRouter initialEntries={['/account/saved']}>
        <AuthProvider>
          <I18nProvider><DemoBar onReset={() => {}} /><Go /></I18nProvider>
        </AuthProvider>
      </MemoryRouter>
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Aigerim S.' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument())
    act(() => go('/login'))
    expect(await screen.findByText('/account/my')).toBeInTheDocument()
  })

  it('one click signs in also after the password of the teacher was changed, and keeps the changes', async () => {
    const token = await signIn()
    await call('POST', '/auth/change-password', { token, body: { currentPassword: 'demo1234 ', newPassword: 'another' } })
    expect((await call('POST', '/auth/login', { body: { email: content.users[0].email, password: 'demo1234' } })).status).toBe(401)
    await call('POST', '/forum/threads', { token, body: { title: 'Still here' } })
    const onReset = renderSite('/experience/forum')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as Aigerim S.' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument())
    expect(onReset).not.toHaveBeenCalled()
    expect(await screen.findByText('Still here')).toBeInTheDocument()
  })

  it('a change of the language keeps what is typed on the page', async () => {
    localStorage.setItem('token', await signIn())
    renderSite('/experience/forum')
    await userEvent.type(await screen.findByLabelText('Topic', undefined, { timeout: 4000 }), 'My draft')
    await act(async () => screen.getByRole('button', { name: 'RU' }).click())
    expect(screen.getByDisplayValue('My draft')).toBeInTheDocument()
  })

  it('says when the browser does not keep the changes', async () => {
    renderSite('/about')
    await screen.findByRole('complementary', { name: 'About the demo' })
    act(() => void window.dispatchEvent(new Event(DEMO_UNSAVED_EVENT)))
    expect(screen.getByText(/does not keep the changes/)).toBeInTheDocument()
  })
})
