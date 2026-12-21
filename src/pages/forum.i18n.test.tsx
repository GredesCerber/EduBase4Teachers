import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import * as apiModule from '@/api/axios'
import Forum, { ForumThreadPage } from '@/pages/Forum'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, listForumThreads: vi.fn(), getForumThreadApi: vi.fn() }
})

const listForumThreads = vi.mocked(apiModule.listForumThreads)
const getForumThreadApi = vi.mocked(apiModule.getForumThreadApi)

const thread = {
  id: 1,
  title: 'Как вести урок?',
  author_name: 'Иван Петров',
  posts_count: 3,
  likes_count: 2,
  my_like: false,
  created_at: '2026-01-01T10:00:00Z',
  last_post_at: '2026-01-02T10:00:00Z',
}

const post = {
  id: 7,
  author_name: 'Мария',
  content: 'Попробуйте групповую работу',
  created_at: '2026-01-02T10:00:00Z',
  files: [],
  reactions: { likes: 1, dislikes: 0, emojis: {} },
}

describe('Forum i18n', () => {
  beforeEach(() => {
    localStorage.clear()
    listForumThreads.mockReset()
    getForumThreadApi.mockReset()
    listForumThreads.mockResolvedValue({ threads: [thread] } as never)
    getForumThreadApi.mockResolvedValue({ thread, posts: [post] } as never)
  })

  it('renders the list in English and keeps user content', async () => {
    renderWithProviders(<Forum />, { lang: 'en' })
    expect(await screen.findByText('Как вести урок?')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Forum' })).toBeInTheDocument()
    expect(screen.getByText('Discussions')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Newest' })).toBeInTheDocument()
    expect(screen.getByText(/Author: Иван Петров · Posts: 3 · Updated:/)).toBeInTheDocument()
  })

  it('renders the list in Russian', async () => {
    renderWithProviders(<Forum />, { lang: 'ru' })
    expect(await screen.findByText('Как вести урок?')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Форум' })).toBeInTheDocument()
    expect(screen.getByText('Обсуждения')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Новые' })).toBeInTheDocument()
    expect(screen.getByText(/Автор: Иван Петров · Сообщений: 3 · Обновлено:/)).toBeInTheDocument()
  })

  const renderThread = (lang: 'en' | 'ru') =>
    renderWithProviders(
      <Routes>
        <Route path="/experience/forum/:id" element={<ForumThreadPage />} />
      </Routes>,
      { lang, route: '/experience/forum/1' }
    )

  it('renders the thread page in English and keeps user content', async () => {
    renderThread('en')
    expect(await screen.findByRole('heading', { name: 'Как вести урок?' })).toBeInTheDocument()
    expect(screen.getByText('Попробуйте групповую работу')).toBeInTheDocument()
    expect(screen.getByText('Log in to post messages.')).toBeInTheDocument()
  })

  it('renders the thread page in Russian', async () => {
    renderThread('ru')
    expect(await screen.findByRole('heading', { name: 'Как вести урок?' })).toBeInTheDocument()
    expect(screen.getByText('Попробуйте групповую работу')).toBeInTheDocument()
    expect(screen.getByText('Чтобы отправлять сообщения, войдите в аккаунт.')).toBeInTheDocument()
  })

  it('shows a translated error when the thread cannot be loaded', async () => {
    getForumThreadApi.mockRejectedValue(new Error('boom'))
    renderThread('en')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the thread')
  })
})
