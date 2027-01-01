// The API of the demo: the same addresses, answers and error codes as server/app.js, over data in the browser.
// It exists only in the demo build (src/demo/main.tsx); there are no administrators in it.
import catalog from '../../shared/catalog.json'
import { formatDate } from '@/utils/date'
import { LOCALES, type Lang } from '@/i18n/lang'
import { NEWS, ONE_CLICK_LOGIN, SAMPLE_PASSWORD, type DemoFile, type DemoMaterial, type DemoPost, type DemoThread, type DemoUser, type Text } from './data'
import type { DemoStore } from './store'

export type DemoRequest = {
  method: string
  /** Without the '/api' at the start */
  path: string
  params?: Record<string, unknown>
  /** FormData or the fields of a JSON body */
  body?: FormData | Record<string, unknown>
  token?: string | null
}
export type DemoResponse = { status: number; data: any }
export type DemoApi = {
  handle: (request: DemoRequest) => Promise<DemoResponse>
  /** The address and the name of a file to download. */
  file: (kind: 'materials' | 'files', id: number) => { url: string; name: string } | null
  /** Counts a download, as the server does. */
  countDownload: (kind: 'materials' | 'files', id: number) => Promise<void>
  /** The name to save a file under when its address is one the browser cannot show. */
  attachmentName: (url: string) => string | null
}

const MIN_PASSWORD_LENGTH = 6
const MAX_FILE_SIZE = 20 * 1024 * 1024
const MAX_FILES = 10
const SUBJECTS = new Set(catalog.subjects.map((s) => s.value))
const TYPES = new Set(catalog.types.map((t) => t.value))
const GRADES = new Set(Array.from({ length: 11 }, (_, i) => String(i + 1)))

const OFFICE = 'application/vnd.openxmlformats-officedocument.'
const MATERIAL_MIMES = new Set(['application/pdf', 'application/msword', `${OFFICE}wordprocessingml.document`, 'application/vnd.ms-powerpoint', `${OFFICE}presentationml.presentation`, 'image/jpeg', 'image/png'])
const FORUM_MIMES = new Set([...MATERIAL_MIMES, 'application/vnd.ms-excel', `${OFFICE}spreadsheetml.sheet`, 'text/plain', 'image/gif', 'image/webp', 'application/zip', 'application/x-zip-compressed', 'application/x-rar-compressed', 'application/vnd.rar', 'application/x-7z-compressed'])
const FORUM_ENDINGS = /\.(pdf|docx?|pptx?|xlsx?|txt|jpe?g|png|gif|webp|zip|rar|7z)$/i
const SHOWN_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'])

/** Files of the made-up materials, drawn by scripts/make-demo-files.mjs: path -> address in the build. */
const SAMPLES = import.meta.glob('../../shared/demo-files/**/*.{pdf,png}', { query: '?url', import: 'default', eager: true }) as Record<string, string>

class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code)
  }
}
const fail = (status: number, code: string): never => {
  throw new ApiError(status, code)
}

// Not a secret and not a signature: there is no other side to protect, every account lives in the visitor's browser
const tokenOf = (user: DemoUser) => `demo-${user.id}`

const normalizeEmail = (email: unknown) => String(email || '').trim().toLowerCase()
const clean = (text: unknown) => String(text).normalize('NFC')
const byDate = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at)
const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Number(value ?? fallback)
  return Math.trunc(Math.min(Math.max(Number.isFinite(n) ? n : fallback, min), max))
}
const words = (text: string) => text.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

async function hashPassword(password: string, salt: string) {
  const bytes = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes.encode(salt), iterations: 100_000 }, key, 256)
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function newPassword(password: string) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16)).join('')
  return { salt, hash: await hashPassword(password, salt) }
}

async function passwordMatches(user: DemoUser, typed: string) {
  // As typed, or else without the spaces around it
  for (const password of new Set([typed, typed.trim()])) {
    if (user.password ? (await hashPassword(password, user.password.salt)) === user.password.hash : password === SAMPLE_PASSWORD) return true
  }
  return false
}

function checkFiles(files: File[], allowed: (file: File) => boolean) {
  if (files.length > MAX_FILES) fail(400, 'too_many_files')
  for (const f of files) {
    if (!allowed(f)) fail(400, 'unsupported_file_type')
    if (f.size > MAX_FILE_SIZE) fail(400, 'file_too_large')
    if (f.size === 0) fail(400, 'empty_file')
  }
}
const isMaterialFile = (f: File) => MATERIAL_MIMES.has(f.type)
const isForumFile = (f: File) => FORUM_MIMES.has(f.type) || ((!f.type || f.type === 'application/octet-stream') && FORUM_ENDINGS.test(f.name))

export function createDemoApi(store: DemoStore, getLang: () => Lang): DemoApi {
  const urls = new Map<string, string>()
  const nextId = () => store.state.nextId++
  const now = () => new Date().toISOString()

  const read = (text: Text) => (typeof text === 'string' ? text : text[getLang()])
  // Saving a form without touching a field keeps the field in both languages
  const written = (before: Text | null, value: string): Text => (before !== null && read(before) === value ? before : value)

  // Files

  function urlOf(source: string) {
    const [kind, key] = source.split(/:(.*)/s)
    if (kind === 'sample') return SAMPLES[`../../shared/demo-files/${getLang()}/${key}`]
    let url = urls.get(key)
    if (!url) {
      url = URL.createObjectURL(store.uploads.get(key) ?? new Blob())
      urls.set(key, url)
    }
    return url
  }

  function addFiles(files: File[], isMain: 0 | 1, changed: string[]): DemoFile[] {
    return files.map((f) => {
      const id = nextId()
      // Ids start over after a reset, the keys do not repeat
      const key = `upload-${id}-${Math.random().toString(36).slice(2)}`
      store.uploads.set(key, f)
      changed.push(key)
      return { id, name: f.name.replace(/[<>:"/\\|?*]/g, '_'), source: `upload:${key}`, size: f.size, mime_type: f.type || 'application/octet-stream', is_main: isMain, created_at: now() }
    })
  }

  function dropFiles(files: Array<DemoFile | null>, changed: string[]) {
    for (const f of files) {
      const key = f?.source.startsWith('upload:') ? f.source.slice('upload:'.length) : null
      if (!key) continue
      store.uploads.delete(key)
      changed.push(key)
      const url = urls.get(key)
      if (url) URL.revokeObjectURL(url)
      urls.delete(key)
    }
  }

  const fileFields = (f: DemoFile) => ({ file_url: urlOf(f.source), file_name: read(f.name), size: typeof f.size === 'number' ? f.size : f.size[getLang()], mime_type: f.mime_type })

  // Rows as the server sends them

  const nameOf = (userId: number) => {
    const user = store.state.users.find((u) => u.id === userId)
    return user ? read(user.name) : ''
  }
  const userRow = (u: DemoUser) => ({ id: u.id, email: u.email, name: read(u.name), is_admin: false })
  // The latest first, by whole seconds
  const fileRows = (m: DemoMaterial) => [...m.files].sort((a, b) => b.created_at.slice(0, 19).localeCompare(a.created_at.slice(0, 19))).map((f) => ({ id: f.id, material_id: m.id, ...fileFields(f), is_main: f.is_main, created_at: f.created_at }))
  const plainMaterial = ({ file, files: _files, ...m }: DemoMaterial) => ({
    ...m,
    title: read(m.title),
    description: m.description === null ? null : read(m.description),
    ...(file ? fileFields(file) : { file_url: null, file_name: null, size: null, mime_type: null }),
  })
  const materialRow = (m: DemoMaterial) => ({ ...plainMaterial(m), author_id: m.user_id, author_name: nameOf(m.user_id), attachments: fileRows(m) })
  const lastPostAt = (t: DemoThread) => t.posts[t.posts.length - 1]?.created_at ?? t.created_at
  const threadRow = (t: DemoThread) => ({
    id: t.id,
    user_id: t.user_id,
    title: read(t.title),
    posts_count: t.posts.length,
    last_post_at: lastPostAt(t),
    created_at: t.created_at,
    updated_at: lastPostAt(t),
    author_name: nameOf(t.user_id),
    likes_count: t.likes.length,
  })
  const reactionsOf = (p: DemoPost, userId?: number) => {
    const emojis: Record<string, number> = {}
    for (const r of p.reactions) if (r.type === 'emoji' && r.emoji) emojis[r.emoji] = (emojis[r.emoji] || 0) + 1
    return {
      likes: p.reactions.filter((r) => r.type === 'like').length,
      dislikes: p.reactions.filter((r) => r.type === 'dislike').length,
      emojis,
      my: p.reactions.filter((r) => r.user_id === userId).map((r) => ({ type: r.type, emoji: r.emoji })),
    }
  }

  // Looking things up

  const visitor = (req: DemoRequest) => store.state.users.find((u) => tokenOf(u) === req.token)
  const signedIn = (req: DemoRequest) => visitor(req) ?? fail(401, 'unauthorized')
  const idFrom = (value: unknown) => {
    const id = Number(value)
    return Number.isInteger(id) && id > 0 ? id : fail(400, 'invalid_id')
  }
  const materialBy = (id: unknown) => {
    const number = idFrom(id)
    return store.state.materials.find((m) => m.id === number) ?? fail(404, 'not_found')
  }
  const ownMaterial = (id: unknown, user: DemoUser) => {
    const m = materialBy(id)
    return m.user_id === user.id ? m : fail(403, 'forbidden')
  }
  const ownFile = (id: unknown, user: DemoUser) => {
    const number = idFrom(id)
    const m = store.state.materials.find((x) => x.files.some((f) => f.id === number)) ?? fail(404, 'not_found')
    if (m.user_id !== user.id) fail(403, 'forbidden')
    return { m, file: m.files.find((f) => f.id === number)! }
  }
  const threadBy = (id: unknown) => {
    const number = idFrom(id)
    return store.state.threads.find((t) => t.id === number) ?? fail(404, 'not_found')
  }
  const postBy = (id: unknown) => {
    const number = idFrom(id)
    const thread = store.state.threads.find((t) => t.posts.some((p) => p.id === number)) ?? fail(404, 'not_found')
    return { thread, post: thread.posts.find((p) => p.id === number)! }
  }

  const fields = (req: DemoRequest): Record<string, any> => (req.body instanceof FormData ? Object.fromEntries(req.body) : (req.body ?? {}))
  const filesOf = (req: DemoRequest, field: string) => (req.body instanceof FormData ? req.body.getAll(field).filter((f): f is File => f instanceof File) : [])
  const checkCatalog = ({ subject, type, grade }: Record<string, unknown>) => {
    if (subject !== undefined && !SUBJECTS.has(String(subject))) fail(400, 'invalid_subject')
    if (type !== undefined && !TYPES.has(String(type))) fail(400, 'invalid_type')
    if (grade !== undefined && !GRADES.has(String(grade))) fail(400, 'invalid_grade')
  }

  // Full-text search of the server in short: every word of the query starts a word of the title or the description,
  // and the materials with more of them in the title come first
  function search(list: DemoMaterial[], query: string) {
    const wanted = words(query.slice(0, 200)).slice(0, 6)
    if (!wanted.length) return list
    const starts = (text: string, word: string) => words(text).some((w) => w.startsWith(word))
    const inTitle = (m: DemoMaterial) => wanted.filter((w) => starts(read(m.title), w)).length
    return list
      .filter((m) => wanted.every((w) => starts(`${read(m.title)} ${m.description === null ? '' : read(m.description)}`, w)))
      .sort((a, b) => inTitle(b) - inTitle(a))
  }

  type Answer = { status?: number; data: unknown; changed?: string[] | true }
  type Route = [method: string, path: RegExp, answer: (req: DemoRequest, id: string) => Answer | Promise<Answer>]

  const addMaterialFiles = (isMain: 0 | 1) => (req: DemoRequest, id: string): Answer => {
    const user = signedIn(req)
    const files = filesOf(req, 'files')
    checkFiles(files, isMaterialFile)
    const m = ownMaterial(id, user)
    const changed: string[] = []
    const added = addFiles(files, isMain, changed)
    m.files.push(...added)
    return { status: 201, data: { files: fileRows(m).filter((row) => added.some((f) => f.id === row.id)) }, changed }
  }

  const routes: Route[] = [
    ['GET', /^\/health$/, () => ({ data: { ok: true } })],

    // Accounts
    ['POST', /^\/auth\/register$/, async (req) => {
      const { name, password } = fields(req)
      const email = normalizeEmail(fields(req).email)
      if (!email || !name || !password) fail(400, 'missing_fields')
      if (String(password).length < MIN_PASSWORD_LENGTH) fail(400, 'password_too_short')
      const secret = await newPassword(String(password))
      if (store.state.users.some((u) => u.email === email)) fail(409, 'email_in_use')
      const user: DemoUser = { id: nextId(), email, name: String(name), created_at: now(), password: secret }
      store.state.users.push(user)
      return { status: 201, data: { token: tokenOf(user), user: userRow(user) }, changed: true }
    }],
    ['POST', /^\/auth\/login$/, async (req) => {
      const { email, password } = fields(req)
      if (!email || !password) fail(400, 'missing_fields')
      // The button of the demo bar works also after the visitor changed the address or the password of this teacher
      if (email === ONE_CLICK_LOGIN) return { data: { token: tokenOf(store.state.users[0]), user: userRow(store.state.users[0]) } }
      const user = store.state.users.find((u) => u.email === normalizeEmail(email))
      if (!user || !(await passwordMatches(user, String(password)))) return fail(401, 'invalid_credentials')
      return { data: { token: tokenOf(user), user: userRow(user) } }
    }],
    ['GET', /^\/auth\/me$/, (req) => ({ data: { user: userRow(signedIn(req)) } })],
    ['PUT', /^\/auth\/profile$/, (req) => {
      const user = signedIn(req)
      const { name } = fields(req)
      const email = normalizeEmail(fields(req).email)
      if (!name || !email) fail(400, 'missing_fields')
      if (store.state.users.some((u) => u.email === email && u !== user)) fail(409, 'email_in_use')
      Object.assign(user, { name: written(user.name, String(name)), email })
      return { data: { user: userRow(user) }, changed: true }
    }],
    ['POST', /^\/auth\/change-password$/, async (req) => {
      const user = signedIn(req)
      const { currentPassword, newPassword: wanted } = fields(req)
      if (!currentPassword || !wanted) fail(400, 'missing_fields')
      if (String(wanted).length < MIN_PASSWORD_LENGTH) fail(400, 'password_too_short')
      if (!(await passwordMatches(user, String(currentPassword)))) fail(401, 'wrong_current_password')
      user.password = await newPassword(String(wanted))
      return { data: { ok: true }, changed: true }
    }],

    // Materials
    ['GET', /^\/materials$/, (req) => {
      const { q = '', subject, grade, type, sort, limit, offset, favorite } = (req.params ?? {}) as Record<string, any>
      const user = visitor(req)
      const list = store.state.materials
        .filter((m) => (!subject || m.subject === subject) && (!grade || m.grade === String(grade)) && (!type || m.type === type))
        .filter((m) => String(favorite) !== '1' || !user || store.state.favorites.some((f) => f.user_id === user.id && f.material_id === m.id))
        .sort(sort === 'popular' ? (a, b) => b.downloads - a.downloads || b.views - a.views || byDate(a, b) : byDate)
      const found = search(list, String(q ?? ''))
      if (sort === 'popular') found.sort((a, b) => b.downloads - a.downloads || b.views - a.views || byDate(a, b))
      const from = clamp(offset, 0, 10000, 0)
      return { data: { materials: found.slice(from, from + clamp(limit, 1, 100, 20)).map(materialRow) } }
    }],
    ['GET', /^\/materials\/mine$/, (req) => {
      const user = signedIn(req)
      return { data: { materials: store.state.materials.filter((m) => m.user_id === user.id).sort(byDate).map(materialRow) } }
    }],
    ['GET', /^\/materials\/favorites$/, (req) => {
      const user = signedIn(req)
      const saved = new Set(store.state.favorites.filter((f) => f.user_id === user.id).map((f) => f.material_id))
      return { data: { materials: store.state.materials.filter((m) => saved.has(m.id)).sort(byDate).slice(0, 100).map(materialRow) } }
    }],
    ['POST', /^\/materials$/, (req) => {
      const user = signedIn(req)
      const files = filesOf(req, 'file')
      checkFiles(files, isMaterialFile)
      const { title, subject, grade, type, link, description } = fields(req)
      if (!String(title ?? '').trim() || !subject || !grade || !type) fail(400, 'missing_fields')
      checkCatalog({ subject, grade, type })
      if (!files.length) fail(400, 'main_file_required')
      const changed: string[] = []
      const id = nextId()
      const [file, ...others] = addFiles(files, 1, changed)
      const m: DemoMaterial = {
        id,
        user_id: user.id,
        title: clean(title),
        subject,
        grade,
        type,
        description: description ? clean(description) : null,
        link: link ? String(link) : null,
        created_at: now(),
        views: 0,
        downloads: 0,
        file,
        files: others,
      }
      store.state.materials.push(m)
      return { status: 201, data: { material: { ...plainMaterial(m), author_id: user.id, author_name: nameOf(user.id) } }, changed }
    }],
    ['PUT', /^\/materials\/(\w+)$/, (req, id) => {
      const user = signedIn(req)
      const files = filesOf(req, 'file')
      if (files.length > 1) fail(400, 'too_many_files')
      checkFiles(files, isMaterialFile)
      const m = ownMaterial(id, user)
      const { title, subject, grade, type, link, description } = fields(req)
      if (title !== undefined && !String(title ?? '').trim()) fail(400, 'missing_fields')
      checkCatalog({ subject, grade, type })
      const changed: string[] = []
      if (title !== undefined) m.title = written(m.title, clean(title))
      if (description !== undefined) m.description = description === null ? null : written(m.description, clean(description))
      if (subject !== undefined) m.subject = subject
      if (grade !== undefined) m.grade = grade
      if (type !== undefined) m.type = type
      if (link !== undefined) m.link = link === null ? null : String(link)
      if (files.length) {
        dropFiles([m.file], changed)
        m.file = addFiles(files, 1, changed)[0]
      }
      return { data: { material: plainMaterial(m) }, changed }
    }],
    ['DELETE', /^\/materials\/(\w+)$/, (req, id) => {
      const m = ownMaterial(id, signedIn(req))
      const changed: string[] = []
      dropFiles([m.file, ...m.files], changed)
      store.state.materials.splice(store.state.materials.indexOf(m), 1)
      store.state.favorites = store.state.favorites.filter((f) => f.material_id !== m.id)
      return { data: { ok: true }, changed }
    }],
    ['POST', /^\/materials\/(\w+)\/favorite$/, (req, id) => {
      const user = signedIn(req)
      const m = materialBy(id)
      if (!store.state.favorites.some((f) => f.user_id === user.id && f.material_id === m.id)) store.state.favorites.push({ user_id: user.id, material_id: m.id })
      return { data: { ok: true }, changed: true }
    }],
    ['DELETE', /^\/materials\/(\w+)\/favorite$/, (req, id) => {
      const user = signedIn(req)
      const number = idFrom(id)
      store.state.favorites = store.state.favorites.filter((f) => f.user_id !== user.id || f.material_id !== number)
      return { data: { ok: true }, changed: true }
    }],
    ['POST', /^\/materials\/(\w+)\/view$/, (_req, id) => {
      materialBy(id).views += 1
      return { data: { ok: true }, changed: true }
    }],

    // Files of a material
    ['GET', /^\/materials\/(\w+)\/files$/, (_req, id) => {
      const number = idFrom(id)
      const m = store.state.materials.find((x) => x.id === number)
      return { data: { files: m ? fileRows(m) : [] } }
    }],
    ['POST', /^\/materials\/(\w+)\/files$/, addMaterialFiles(0)],
    ['POST', /^\/materials\/(\w+)\/mains$/, addMaterialFiles(1)],
    ['POST', /^\/files\/(\w+)\/mark-main$/, (req, id) => {
      const { m, file } = ownFile(id, signedIn(req))
      file.is_main = 1
      return { data: { ok: true, files: fileRows(m) }, changed: true }
    }],
    ['DELETE', /^\/files\/(\w+)$/, (req, id) => {
      const { m, file } = ownFile(id, signedIn(req))
      if (!m.file && m.files.length === 1) fail(400, 'last_file')
      const changed: string[] = []
      dropFiles([file], changed)
      m.files.splice(m.files.indexOf(file), 1)
      return { data: { ok: true }, changed }
    }],
    ['DELETE', /^\/materials\/(\w+)\/main$/, (req, id) => {
      const m = ownMaterial(id, signedIn(req))
      if (!m.file) fail(400, 'no_main_file')
      if (!m.files.length) fail(400, 'last_file')
      const changed: string[] = []
      dropFiles([m.file], changed)
      m.file = null
      return { data: { ok: true, material: plainMaterial(m), files: fileRows(m) }, changed }
    }],

    // Forum
    ['GET', /^\/forum\/threads$/, (req) => {
      const { q = '', limit, offset, sort } = (req.params ?? {}) as Record<string, any>
      const user = visitor(req)
      const query = clean(q).toLowerCase()
      const from = clamp(offset, 0, 10000, 0)
      const threads = store.state.threads
        .filter((t) => read(t.title).toLowerCase().includes(query))
        .sort((a, b) => (sort === 'top' ? b.likes.length - a.likes.length : 0) || lastPostAt(b).localeCompare(lastPostAt(a)))
        .slice(from, from + clamp(limit, 1, 50, 20))
      return { data: { threads: threads.map((t) => ({ ...threadRow(t), ...(user && { my_like: t.likes.includes(user.id) }) })) } }
    }],
    ['POST', /^\/forum\/threads$/, (req) => {
      const user = signedIn(req)
      const title = clean(fields(req).title ?? '').trim()
      if (title.length < 3) fail(400, 'title_too_short')
      const t: DemoThread = { id: nextId(), user_id: user.id, title, created_at: now(), likes: [], posts: [] }
      store.state.threads.push(t)
      return { status: 201, data: { thread: threadRow(t) }, changed: true }
    }],
    ['GET', /^\/forum\/threads\/(\w+)$/, (req, id) => {
      const t = threadBy(id)
      const user = visitor(req)
      const before = req.params?.before === undefined ? Infinity : idFrom(req.params.before)
      const earlier = t.posts.filter((p) => p.id < before)
      const posts = earlier.slice(-100).map((p) => ({
        id: p.id,
        thread_id: t.id,
        user_id: p.user_id,
        author_name: nameOf(p.user_id),
        content: read(p.content),
        created_at: p.created_at,
        files: p.files.map((f) => ({ id: f.id, post_id: p.id, ...fileFields(f), created_at: f.created_at })),
        reactions: reactionsOf(p, user?.id),
      }))
      return { data: { thread: { ...threadRow(t), my_like: !!user && t.likes.includes(user.id) }, posts, has_more: earlier.length > posts.length } }
    }],
    ['POST', /^\/forum\/threads\/(\w+)\/like$/, (req, id) => {
      const user = signedIn(req)
      const t = threadBy(id)
      const my_like = !t.likes.includes(user.id)
      t.likes = my_like ? [...t.likes, user.id] : t.likes.filter((u) => u !== user.id)
      return { data: { likes_count: t.likes.length, my_like }, changed: true }
    }],
    ['POST', /^\/forum\/threads\/(\w+)\/posts$/, (req, id) => {
      const user = signedIn(req)
      const files = filesOf(req, 'files')
      checkFiles(files, isForumFile)
      const number = idFrom(id)
      const content = String(fields(req).content || '').trim()
      if (!content && !files.length) fail(400, 'empty_message')
      const t = threadBy(number)
      const changed: string[] = []
      const post: DemoPost = { id: nextId(), user_id: user.id, content, created_at: now(), files: addFiles(files, 0, changed), reactions: [] }
      t.posts.push(post)
      return { status: 201, data: { postId: post.id }, changed }
    }],
    ['DELETE', /^\/forum\/posts\/(\w+)$/, (req, id) => {
      const user = signedIn(req)
      const { thread, post } = postBy(id)
      if (post.user_id !== user.id) fail(403, 'forbidden')
      const changed: string[] = []
      dropFiles(post.files, changed)
      thread.posts.splice(thread.posts.indexOf(post), 1)
      return { data: { ok: true }, changed }
    }],
    ['DELETE', /^\/forum\/threads\/(\w+)$/, (req) => {
      signedIn(req)
      return fail(403, 'forbidden')
    }],
    ['POST', /^\/forum\/posts\/(\w+)\/react$/, (req, id) => {
      const user = signedIn(req)
      const number = idFrom(id)
      const type = String(fields(req).type)
      const emoji = fields(req).emoji ? String(fields(req).emoji) : null
      if (!['like', 'dislike', 'emoji'].includes(type)) fail(400, 'invalid_reaction')
      const { post } = postBy(number)
      const same = post.reactions.find((r) => r.user_id === user.id && r.type === type && r.emoji === emoji)
      // A like replaces a dislike and the other way round
      const replaced = (r: { user_id: number; type: string }) => r.user_id === user.id && type !== 'emoji' && r.type !== 'emoji'
      post.reactions = same ? post.reactions.filter((r) => r !== same) : [...post.reactions.filter((r) => !replaced(r)), { user_id: user.id, type, emoji }]
      return { data: { reactions: reactionsOf(post, user.id) }, changed: true }
    }],

    // News of the demo are made up and lead to its own pages; no other site is asked
    ['GET', /^\/news\/inform$/, () => ({
      data: {
        items: NEWS.map((n) => ({
          title: read(n.title),
          summary: read(n.summary),
          url: import.meta.env.BASE_URL.replace(/\/$/, '') + n.path,
          image: null,
          publishedAt: formatDate(new Date(Date.now() - n.daysAgo * 86_400_000).toISOString(), LOCALES[getLang()]),
        })),
        cached: false,
      },
    })],
  ]

  async function handle(req: DemoRequest): Promise<DemoResponse> {
    try {
      for (const [method, path, answer] of routes) {
        const match = method === req.method.toUpperCase() ? path.exec(req.path) : null
        if (!match) continue
        const { status = 200, data, changed } = await answer(req, match[1])
        if (changed) await store.save(changed === true ? [] : changed)
        // A copy, as if it came over the network: a page cannot change the data behind
        return { status, data: JSON.parse(JSON.stringify(data)) }
      }
      return { status: 404, data: { code: 'not_found' } }
    } catch (e) {
      if (!(e instanceof ApiError)) throw e
      return { status: e.status, data: { code: e.code, ...(e.code === 'password_too_short' && { min: MIN_PASSWORD_LENGTH }) } }
    }
  }

  const materialOfFile = (kind: 'materials' | 'files', id: number) => store.state.materials.find((m) => (kind === 'materials' ? m.id === id : m.files.some((f) => f.id === id)))

  return {
    handle: (req) => store.run(() => handle(req)),
    file(kind, id) {
      const m = materialOfFile(kind, id)
      const file = kind === 'materials' ? m?.file : m?.files.find((f) => f.id === id)
      return file ? { url: urlOf(file.source), name: read(file.name) } : null
    },
    countDownload: (kind, id) => store.run(async () => {
      const m = materialOfFile(kind, id)
      if (!m) return
      m.downloads += 1
      await store.save()
    }),
    attachmentName(url) {
      const key = [...urls].find(([, known]) => known === url)?.[0]
      if (!key) return null
      const all = [...store.state.materials.flatMap((m) => [m.file, ...m.files]), ...store.state.threads.flatMap((t) => t.posts.flatMap((p) => p.files))]
      const file = all.find((f) => f?.source === `upload:${key}`)
      return file && !SHOWN_MIMES.has(file.mime_type) ? read(file.name) : null
    },
  }
}
