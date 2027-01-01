import content from '../../shared/demo.json'
import { LANGS, type Lang } from '@/i18n/lang'

/** Made-up content exists in every language of the site; what a visitor writes is kept as written. */
export type Text = string | Record<Lang, string>

export type DemoFile = {
  id: number
  name: Text
  /** 'sample:<number>.<ext>' for a file that comes with the demo, 'upload:<key>' for one the visitor added */
  source: string
  size: number | Record<Lang, number>
  mime_type: string
  is_main: 0 | 1
  created_at: string
}
export type DemoUser = { id: number; email: string; name: Text; created_at: string; password?: { salt: string; hash: string } }
export type DemoMaterial = {
  id: number
  user_id: number
  title: Text
  subject: string
  grade: string
  type: string
  description: Text | null
  link: string | null
  created_at: string
  views: number
  downloads: number
  file: DemoFile | null
  files: DemoFile[]
}
export type DemoReaction = { user_id: number; type: string; emoji: string | null }
export type DemoPost = { id: number; user_id: number; content: Text; created_at: string; files: DemoFile[]; reactions: DemoReaction[] }
export type DemoThread = { id: number; user_id: number; title: Text; created_at: string; likes: number[]; posts: DemoPost[] }
export type DemoState = {
  version: number
  nextId: number
  users: DemoUser[]
  materials: DemoMaterial[]
  threads: DemoThread[]
  favorites: Array<{ user_id: number; material_id: number }>
}

/** Raise it when the shape or the content changes: older data in a browser is then replaced. */
export const STATE_VERSION = 2

/** The made-up teachers share this password, which the README prints. */
export const SAMPLE_PASSWORD = 'demo1234'
/** Signs in as the first of them without a password (the demo bar). Not an address, so no account can have it. */
export const ONE_CLICK_LOGIN = 'demo-teacher'
export const DEMO_TEACHER = content.users[0]

const HOUR = 3_600_000
const MIME: Record<string, string> = { pdf: 'application/pdf', png: 'image/png' }

/** The demo as a new visitor finds it. Dates are counted back from `now`, so that it does not look abandoned. */
export function initialState(now = Date.now()): DemoState {
  let id = 0
  const ago = (hours: number) => new Date(now - hours * HOUR).toISOString()
  const users = content.users.map((u) => ({ id: ++id, email: u.email, name: u.name, created_at: ago(24 * 60) }))
  const userId = (index: number) => users[index].id
  const favorites: DemoState['favorites'] = []
  const materials = content.materials.map((m, i): DemoMaterial => {
    const material_id = ++id
    const created_at = ago(m.daysAgo * 24 + i)
    for (const by of m.savedBy) favorites.push({ user_id: userId(by), material_id })
    return {
      id: material_id,
      user_id: userId(m.by),
      title: m.title,
      subject: m.subject,
      grade: m.grade,
      type: m.type,
      description: m.description,
      link: null,
      created_at,
      views: m.views,
      downloads: m.downloads,
      file: {
        id: ++id,
        name: withEnding(m.file.name, m.file.ext),
        source: `sample:${String(i + 1).padStart(2, '0')}.${m.file.ext}`,
        size: m.file.size,
        mime_type: MIME[m.file.ext],
        is_main: 1,
        created_at,
      },
      files: [],
    }
  })
  // The oldest first, so that ids grow with time as they do on the server
  const threads = [...content.threads].reverse().map((t): DemoThread => ({
    id: ++id,
    user_id: userId(t.by),
    title: t.title,
    created_at: ago(t.hoursAgo),
    likes: t.likedBy.map(userId),
    posts: t.posts.map((p) => ({
      id: ++id,
      user_id: userId(p.by),
      content: p.content,
      created_at: ago(t.hoursAgo - p.hoursAfter),
      files: [],
      reactions: p.reactions.map((r) => ({ user_id: userId(r.by), type: r.type, emoji: 'emoji' in r ? (r.emoji ?? null) : null })),
    })),
  }))
  return { version: STATE_VERSION, nextId: id + 1, users, materials, threads, favorites }
}

function withEnding(name: Record<Lang, string>, ext: string) {
  return Object.fromEntries(LANGS.map((l) => [l, `${name[l]}.${ext}`])) as Record<Lang, string>
}

export const NEWS = content.news
