import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import LoginHint from '@/components/LoginHint'
import Section from '@/components/Section'
import ConfirmDialog from '@/components/ConfirmDialog'
import FileInput from '@/components/FileInput'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addForumPostApi, createForumThreadApi, deleteForumPostApi, deleteForumThreadApi, getForumThreadApi, listForumThreads, reactToPost, serverUrl, toggleThreadLike, type ForumPost, type ForumThread } from '@/api/axios'
import { useAuth } from '@/auth/AuthContext'
import { useI18n } from '@/i18n/I18nContext'

export default function Forum() {
  const { t } = useI18n()
  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-bold">{t('forum.title')}</h1>
      <ForumList />
    </div>
  )
}

function ForumList() {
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
      <Section title={t('forum.discussions')} description={t('forum.discussionsDesc')} headerRight={user && (
        <button type="button" className="btn btn-outline" onClick={() => titleInput.current?.focus()}>{t('forum.newThread')}</button>
      )}>
        <div className="flex flex-col md:flex-row gap-3 md:items-end">
          <label className="block w-full md:max-w-xs">
            <span className="block text-sm font-medium mb-1">{t('forum.search')}</span>
            <input className="border rounded-md p-2 w-full" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">{t('forum.sort')}</span>
            <select className="border rounded-md p-2" value={sort} onChange={(e) => setSort(e.target.value as any)}>
              <option value="new">{t('forum.sortNew')}</option>
              <option value="active">{t('forum.sortActive')}</option>
              <option value="top">{t('forum.sortTop')}</option>
            </select>
          </label>
          <button className="btn btn-outline" onClick={load} disabled={loading}>{t('forum.searchBtn')}</button>
        </div>
      </Section>
      <Section>
        <div className="flex flex-col gap-2">
          {error && <div role="alert" className="text-sm text-red-600">{error}</div>}
          {threads.map((th) => (
            <div key={th.id} className="border rounded-md p-3 hover:bg-slate-50 flex items-start justify-between gap-3">
              <Link className="flex-1 min-w-0 break-words" to={`/experience/forum/${th.id}`}>
                <div className="font-medium">{th.title}</div>
                <div className="text-xs text-slate-600">{t('forum.meta', { author: th.author_name, count: th.posts_count, date: formatDateTime(th.last_post_at || th.created_at) })}</div>
              </Link>
              <button onClick={async (e) => {
                e.preventDefault()
                e.stopPropagation()
                try {
                  const res = await toggleThreadLike(th.id)
                  setThreads(prev => prev.map(it => it.id === th.id ? { ...it, likes_count: res.likes_count, my_like: res.my_like } : it))
                } catch (err) {
                  console.error('Failed to toggle like', err)
                }
              }} className={`px-2 py-2 sm:py-1 rounded text-sm whitespace-nowrap ${th.my_like ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}>👍 {th.likes_count ?? 0}</button>
            </div>
          ))}
          {threads.length === 0 && !error && <div className="text-slate-600">{t(searched ? 'forum.notFound' : 'forum.noThreads')}</div>}
        </div>
      </Section>
      {!user && (
        <Section>
          <LoginHint text={t('forum.loginToCreate')} />
        </Section>
      )}
      {user && (
        <Section title={t('forum.newThread')} description={t('forum.newThreadHint')}>
          <form onSubmit={createThread} className="space-y-3">
            {createError && <div role="alert" className="text-sm text-red-600">{createError}</div>}
            <label className="block">
              <span className="block text-sm font-medium mb-1">{t('forum.titleLabel')}</span>
              <input ref={titleInput} className="border rounded-md p-2 w-full" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <div className="flex justify-end">
              <button className="btn btn-primary" disabled={!title.trim() || creating}>{t('forum.create')}</button>
            </div>
          </form>
        </Section>
      )}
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
      setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50)
    } catch (e) {
      setError(errorText(e, 'forum.sendFailed'))
    } finally {
      setSending(false)
    }
  }

  async function react(postId: number, type: 'like' | 'dislike' | 'emoji', emoji?: string) {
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

  return (
    <div className="space-y-4 max-w-4xl">
      {!thread && loading && <div className="text-slate-600">{t('common.loading')}</div>}
      {!thread && !loading && error && <div role="alert" className="text-red-600">{error}</div>}
      {thread && (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h1 className="text-2xl font-bold min-w-0 break-words">{thread.title}</h1>
            <div className="flex items-center gap-2 text-sm">
              <button disabled={liking || !user} onClick={async () => {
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
              }} className={`px-2 py-2 sm:py-1 rounded ${thread.my_like ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}>👍 {thread.likes_count ?? 0}</button>
              {Boolean(user?.is_admin) && (
                <button type="button" className="text-red-600 hover:underline px-2 py-2 sm:py-1" onClick={() => setToDelete('thread')}>{t('forum.deleteThread')}</button>
              )}
            </div>
          </div>
          {error && <div role="alert" className="text-sm text-red-600">{error}</div>}
          <Section>
            {hasMore && (
              <div className="mb-4">
                <button type="button" className="btn btn-outline" onClick={showEarlier} disabled={loadingEarlier}>{t('forum.showEarlier')}</button>
              </div>
            )}
            <ul className="space-y-4">
              {shown.map((p) => (
                <li key={p.id} className="border rounded-md p-3 bg-white">
                  <div className="text-sm text-slate-600 mb-2 flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words">{p.author_name} · {formatDateTime(p.created_at)}</span>
                    {user && (user.is_admin || user.id === p.user_id) && (
                      <button type="button" className="shrink-0 text-red-600 hover:underline px-2 -mx-2 py-2 -my-2 sm:py-0 sm:my-0" onClick={() => setToDelete(p)}>{t('common.delete')}</button>
                    )}
                  </div>
                  {p.content && <div className="whitespace-pre-wrap text-slate-800">{p.content}</div>}
                  {Array.isArray(p.files) && p.files.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm">
                      {p.files.map((f) => (
                        <li key={f.id}>
                          <a href={serverUrl(f.file_url)} className="text-primary-600 hover:underline break-all" target="_blank" rel="noreferrer">{f.file_name}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <button className="px-2 py-2 sm:py-1 rounded whitespace-nowrap bg-slate-100 hover:bg-slate-200" onClick={() => react(p.id, 'like')}>👍 {p.reactions.likes}</button>
                    <button className="px-2 py-2 sm:py-1 rounded whitespace-nowrap bg-slate-100 hover:bg-slate-200" onClick={() => react(p.id, 'dislike')}>👎 {p.reactions.dislikes}</button>
                    {/* A few quick emoji reactions */}
                    {['❤️','👏','🔥','🤝','🎉'].map((e) => (
                      <button key={e} className="px-2 py-2 sm:py-1 rounded whitespace-nowrap bg-slate-100 hover:bg-slate-200" onClick={() => react(p.id, 'emoji', e)}>{e} {(p.reactions.emojis[e] || 0)}</button>
                    ))}
                  </div>
                </li>
              ))}
              {shown.length === 0 && !hasMore && <li className="text-slate-600">{t('forum.noPosts')}</li>}
            </ul>
          </Section>
          {canPost ? (
            <Section title={t('forum.newPost')}>
              <form className="space-y-3" onSubmit={send}>
                {error && <div className="text-sm text-red-600">{error}</div>}
                <textarea className="border rounded-md p-2 w-full min-h-[100px]" aria-label={t('forum.postPlaceholder')} placeholder={t('forum.postPlaceholder')} value={content} onChange={(e) => setContent(e.target.value)} />
                <FileInput key={filesKey} buttonText={t('forum.attach')} multiple accept="*/*" files={files} onSelect={(fs) => setFiles(fs || [])} hint={t('forum.attachHint')} />
                <div className="flex justify-end">
                  <button className="btn btn-primary" disabled={sending || (!content.trim() && files.length === 0)}>{t('forum.send')}</button>
                </div>
              </form>
            </Section>
          ) : (
            <Section>
              <LoginHint text={t('forum.loginToPost')} />
            </Section>
          )}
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
      )}
    </div>
  )
}
