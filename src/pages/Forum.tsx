import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import Avatar from '@/components/Avatar'
import LoginHint from '@/components/LoginHint'
import PageHead from '@/components/PageHead'
import SearchBox from '@/components/SearchBox'
import Section from '@/components/Section'
import ConfirmDialog from '@/components/ConfirmDialog'
import FileInput from '@/components/FileInput'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addForumPostApi, createForumThreadApi, deleteForumPostApi, deleteForumThreadApi, getForumThreadApi, listForumThreads, reactToPost, serverUrl, toggleThreadLike, type ForumPost, type ForumThread } from '@/api/axios'
import { useAuth } from '@/auth/AuthContext'
import { useI18n } from '@/i18n/I18nContext'

type ReactionType = 'like' | 'dislike' | 'emoji'
const REACTIONS: Array<[ReactionType, string]> = [['like', '👍'], ['dislike', '👎'], ['emoji', '❤️'], ['emoji', '👏'], ['emoji', '🔥'], ['emoji', '🤝'], ['emoji', '🎉']]

const PILL = 'inline-flex items-center justify-center min-h-11 min-w-14 gap-1.5 px-3 rounded-full text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed'
const pill = (on: boolean | undefined) => `${PILL} ${on ? 'bg-ink text-white' : 'bg-white enabled:hover:bg-sun'}`

export default function Forum() {
  const { t, errorText, formatDateTime } = useI18n()
  const [threads, setThreads] = useState<ForumThread[]>([])
  const [q, setQ] = useState('')
  const [title, setTitle] = useState('')
  const [sort, setSort] = useState<'new' | 'top' | 'active'>('new')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  // Shown by the form: the list above it can be a screen away on a phone
  const [createError, setCreateError] = useState<string | null>(null)
  const titleInput = useRef<HTMLInputElement | null>(null)
  // True when the shown list is the answer to a search, not to the text now in the box
  const [searched, setSearched] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const res = await listForumThreads({ q: q.trim(), limit: 50, offset: 0, sort })
      setThreads(res.threads || [])
      setSearched(Boolean(q.trim()))
    } catch (e) {
      setError(errorText(e, 'forum.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  // Initial load (avoid referencing local function in deps to satisfy exhaustive-deps)
  useEffect(() => {
    let ignore = false
    ;(async () => {
      setLoading(true)
      try {
        const res = await listForumThreads({ q: '', limit: 50, offset: 0, sort: 'new' })
        if (!ignore) setThreads(res.threads || [])
      } catch (e) {
        if (!ignore) setError(errorText(e, 'forum.loadFailed'))
      } finally {
        if (!ignore) setLoading(false)
      }
    })()
    return () => { ignore = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function createThread(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || creating) return
    setCreateError(null)
    setCreating(true)
    try {
      const res = await createForumThreadApi(title.trim())
      setTitle('')
      navigate(`/experience/forum/${res.thread.id}`)
    } catch (e) {
      setCreateError(errorText(e, 'forum.createFailed'))
    } finally {
      setCreating(false)
    }
  }

  useEffect(() => {
    // auto reload when sort changes
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort])

  return (
    <>
      <PageHead title={t('forum.title')} text={t('forum.discussionsDesc')} actions={user && (
        <button type="button" className="btn btn-primary" onClick={() => titleInput.current?.focus()}>{t('forum.newThread')}</button>
      )}>
        <div className="max-w-4xl">
          <SearchBox label={t('forum.search')} value={q} onChange={setQ} onSubmit={load} disabled={loading} />
        </div>
      </PageHead>

      <div className="wrap grid items-start gap-8 py-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-10">
        <section className="min-w-0">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl">{t('forum.discussions')}</h2>
            <label className="flex items-center gap-3">
              <span className="shrink-0 whitespace-nowrap text-sm font-semibold">{t('forum.sort')}</span>
              <select className="field" value={sort} onChange={(e) => setSort(e.target.value as any)}>
                <option value="new">{t('forum.sortNew')}</option>
                <option value="active">{t('forum.sortActive')}</option>
                <option value="top">{t('forum.sortTop')}</option>
              </select>
            </label>
          </div>
          {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
          <ul className="space-y-3">
            {threads.map((th) => (
              <li key={th.id} className="relative flex items-start gap-4 rounded-2xl bg-sand p-4 has-[a:hover]:bg-sun md:p-5">
                <Avatar name={th.author_name} className="max-sm:hidden" />
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-lg leading-snug md:text-xl">
                    <Link className="after:absolute after:inset-0 after:content-['']" to={`/experience/forum/${th.id}`}>{th.title}</Link>
                  </h3>
                  <p className="mt-1.5 text-sm text-soft">{t('forum.meta', { author: th.author_name, count: th.posts_count, date: formatDateTime(th.last_post_at || th.created_at) })}</p>
                </div>
                <button type="button" disabled={!user} title={user ? undefined : t('forum.loginToReact')} aria-label={t('forum.likes', { n: th.likes_count ?? 0 })} aria-pressed={Boolean(th.my_like)} onClick={async () => {
                  try {
                    const res = await toggleThreadLike(th.id)
                    setThreads(prev => prev.map(it => it.id === th.id ? { ...it, likes_count: res.likes_count, my_like: res.my_like } : it))
                  } catch (err) {
                    console.error('Failed to toggle like', err)
                  }
                }} className={`relative z-10 ${pill(th.my_like)}`}>👍 {th.likes_count ?? 0}</button>
              </li>
            ))}
          </ul>
          {threads.length === 0 && !error && <p className="panel text-lg">{t(loading ? 'common.loading' : searched ? 'forum.notFound' : 'forum.noThreads')}</p>}
        </section>

        <aside className="lg:sticky lg:top-28">
          {user ? (
            <Section title={t('forum.newThread')} description={t('forum.newThreadHint')}>
              <form onSubmit={createThread} className="space-y-4">
                {createError && <div role="alert" className="text-sm text-danger">{createError}</div>}
                <label className="block">
                  <span className="label">{t('forum.titleLabel')}</span>
                  <input ref={titleInput} className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <button className="btn btn-primary w-full" disabled={!title.trim() || creating}>{t('forum.create')}</button>
              </form>
            </Section>
          ) : (
            <Section title={t('forum.newThread')}>
              <LoginHint text={t('forum.loginToCreate')} />
            </Section>
          )}
        </aside>
      </div>
    </>
  )
}

// Already deleted, e.g. in another tab: the result is the one asked for
function ignoreGone(e: unknown) {
  if (!isAxiosError(e) || e.response?.status !== 404) throw e
}

export function ForumThreadPage() {
  const { t, errorText, formatDateTime } = useI18n()
  const { id } = useParams()
  const [thread, setThread] = useState<ForumThread | null>(null)
  const [{ posts, hasMore }, setFeed] = useState<{ posts: ForumPost[]; hasMore: boolean }>({ posts: [], hasMore: false })
  const [loadingEarlier, setLoadingEarlier] = useState(false)
  const [content, setContent] = useState('')
  const [files, setFiles] = useState<File[]>([])
  // A new key resets the file picker, with its note about empty files
  const [filesKey, setFilesKey] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()
  const [liking, setLiking] = useState(false)
  const [sending, setSending] = useState(false)
  const navigate = useNavigate()
  // What the open question is about: the whole thread or one message
  const [toDelete, setToDelete] = useState<'thread' | ForumPost | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // Hidden rather than taken out of the feed: an answer that was on its way must not bring them back,
  // and the first loaded message still marks where the earlier ones begin
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const shown = posts.filter((p) => !deletedIds.includes(p.id))

  async function load() {
    if (!id) return
    setLoading(true)
    try {
      const res = await getForumThreadApi(id)
      setThread(res.thread)
      setFeed({ posts: res.posts || [], hasMore: Boolean(res.has_more) })
    } catch (e) {
      setError(errorText(e, 'forum.threadLoadFailed'))
    } finally {
      setLoading(false)
    }
  }
  // Reload when id changes (inline fetch to avoid local fn dep)
  useEffect(() => {
    if (!id) return
    let ignore = false
    ;(async () => {
      setLoading(true)
      try {
        const res = await getForumThreadApi(id)
        if (!ignore) {
          setThread(res.thread)
          setFeed({ posts: res.posts || [], hasMore: Boolean(res.has_more) })
        }
      } catch (e) {
        if (!ignore) setError(errorText(e, 'forum.threadLoadFailed'))
      } finally {
        if (!ignore) setLoading(false)
      }
    })()
    return () => { ignore = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function showEarlier() {
    if (!id || !posts.length) return
    const before = posts[0].id
    setError(null)
    setLoadingEarlier(true)
    try {
      const res = await getForumThreadApi(id, { before })
      // Skip the reply if the list was reloaded in the meantime
      setFeed((prev) => prev.posts[0]?.id === before ? { posts: [...(res.posts || []), ...prev.posts], hasMore: Boolean(res.has_more) } : prev)
    } catch (e) {
      setError(errorText(e, 'forum.threadLoadFailed'))
    } finally {
      setLoadingEarlier(false)
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!id) return
    if (sending || (!content.trim() && files.length === 0)) return
    setError(null)
    setSending(true)
    try {
      await addForumPostApi(id, { content: content.trim(), files })
      setContent('')
      setFiles([])
      setFilesKey((k) => k + 1)
      await load()
      // Scroll to bottom in a simple way
      setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 50)
    } catch (e) {
      setError(errorText(e, 'forum.sendFailed'))
    } finally {
      setSending(false)
    }
  }

  async function react(postId: number, type: ReactionType, emoji?: string) {
    try {
      const res = await reactToPost(postId, { type, emoji })
      setFeed((prev) => ({ ...prev, posts: prev.posts.map((p) => p.id === postId ? { ...p, reactions: res.reactions } : p) }))
    } catch (e) {
      setError(errorText(e, 'forum.reactFailed'))
    }
  }

  function closeDelete() {
    if (deleting) return
    setToDelete(null)
    setDeleteError(null)
  }

  async function confirmDelete() {
    if (!toDelete || !thread || deleting) return
    setDeleteError(null)
    setDeleting(true)
    try {
      if (toDelete === 'thread') {
        await deleteForumThreadApi(thread.id).catch(ignoreGone)
        navigate('/experience/forum', { replace: true })
        return
      }
      await deleteForumPostApi(toDelete.id).catch(ignoreGone)
      setDeletedIds((prev) => [...prev, toDelete.id])
      setToDelete(null)
    } catch (e) {
      setDeleteError(errorText(e, 'forum.deleteFailed'))
    } finally {
      setDeleting(false)
    }
  }

  const canPost = !!user

  if (!thread) {
    return (
      <div className="wrap py-10">
        {loading && <p role="status" className="text-soft">{t('common.loading')}</p>}
        {!loading && error && <div role="alert" className="text-lg text-danger">{error}</div>}
        {!loading && <Link to="/experience/forum" className="btn btn-outline mt-5">{t('forum.allThreads')}</Link>}
      </div>
    )
  }

  return (
    <>
      <PageHead title={thread.title}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link to="/experience/forum" className="link py-2 font-semibold">{t('forum.allThreads')}</Link>
          <button type="button" disabled={liking || !user} title={user ? undefined : t('forum.loginToReact')} aria-label={t('forum.likes', { n: thread.likes_count ?? 0 })} aria-pressed={Boolean(thread.my_like)} onClick={async () => {
            if (!id || !user) return
            try {
              setLiking(true)
              const res = await toggleThreadLike(id)
              setThread(prev => prev ? { ...prev, likes_count: res.likes_count, my_like: res.my_like } : prev)
            } catch (e) {
              setError(errorText(e, 'forum.likeFailed'))
            } finally {
              setLiking(false)
            }
          }} className={pill(thread.my_like)}>👍 {thread.likes_count ?? 0}</button>
          {Boolean(user?.is_admin) && (
            <button type="button" className="link-danger py-2 font-semibold" onClick={() => setToDelete('thread')}>{t('forum.deleteThread')}</button>
          )}
        </div>
      </PageHead>

      <div className="wrap grid items-start gap-8 py-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-10">
        <section className="min-w-0">
          <h2 className="sr-only">{t('forum.posts')}</h2>
          {error && <div role="alert" className="mb-4 text-danger">{error}</div>}
          {hasMore && (
            <button type="button" className="btn btn-outline mb-5" onClick={showEarlier} disabled={loadingEarlier}>{t('forum.showEarlier')}</button>
          )}
          <ul className="space-y-4">
            {shown.map((p) => (
              <li key={p.id} className="rounded-2xl bg-sand p-4 md:p-6">
                <div className="mb-3 flex items-start gap-3">
                  <Avatar name={p.author_name} />
                  <div className="min-w-0 flex-1 text-sm">
                    <span className="block break-words text-base font-semibold">{p.author_name}</span>
                    <span className="text-soft">{formatDateTime(p.created_at)}</span>
                  </div>
                  {user && (user.is_admin || user.id === p.user_id) && (
                    <button type="button" className="link-danger shrink-0 py-2 text-sm" onClick={() => setToDelete(p)}>{t('common.delete')}</button>
                  )}
                </div>
                {p.content && <div className="max-w-prose whitespace-pre-wrap break-words text-[17px] leading-relaxed">{p.content}</div>}
                {Array.isArray(p.files) && p.files.length > 0 && (
                  <ul className="mt-3">
                    {p.files.map((f) => (
                      <li key={f.id}>
                        <a href={serverUrl(f.file_url)} className="link inline-block break-all py-1.5 font-medium" target="_blank" rel="noreferrer">{f.file_name}</a>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2" title={user ? undefined : t('forum.loginToReact')}>
                  {/* A few quick emoji reactions */}
                  {REACTIONS.map(([type, emoji]) => {
                    const mine = (p.reactions.my ?? []).some((r) => r.type === type && (type !== 'emoji' || r.emoji === emoji))
                    const count = type === 'like' ? p.reactions.likes : type === 'dislike' ? p.reactions.dislikes : p.reactions.emojis[emoji] || 0
                    return <button key={emoji} type="button" disabled={!user} aria-pressed={mine} className={pill(mine)} onClick={() => react(p.id, type, type === 'emoji' ? emoji : undefined)}>{emoji} {count}</button>
                  })}
                </div>
              </li>
            ))}
            {shown.length === 0 && !hasMore && <li className="panel text-lg">{t('forum.noPosts')}</li>}
          </ul>
        </section>

        <aside className="lg:sticky lg:top-28">
          {canPost ? (
            <Section title={t('forum.newPost')}>
              <form className="space-y-4" onSubmit={send}>
                <textarea className="field min-h-40" aria-label={t('forum.postPlaceholder')} placeholder={t('forum.postPlaceholder')} value={content} onChange={(e) => setContent(e.target.value)} />
                <FileInput key={filesKey} buttonText={t('forum.attach')} multiple accept="*/*" files={files} onSelect={(fs) => setFiles(fs || [])} hint={t('forum.attachHint')} />
                {error && <div className="text-sm text-danger">{error}</div>}
                <button className="btn btn-primary w-full" disabled={sending || (!content.trim() && files.length === 0)}>{t('forum.send')}</button>
              </form>
            </Section>
          ) : (
            <Section title={t('forum.newPost')}>
              <LoginHint text={t('forum.loginToPost')} />
            </Section>
          )}
        </aside>
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        title={t(toDelete === 'thread' ? 'forum.deleteThreadTitle' : 'forum.deletePostTitle')}
        description={t(toDelete === 'thread' ? 'forum.deleteThreadText' : 'forum.deletePostText')}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
        loading={deleting}
        error={deleteError}
      />
    </>
  )
}
