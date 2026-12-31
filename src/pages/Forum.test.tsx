import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import * as apiModule from '@/api/axios'
import { ForumThreadPage } from '@/pages/Forum'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getForumThreadApi: vi.fn(), addForumPostApi: vi.fn() }
})

const addForumPostApi = vi.mocked(apiModule.addForumPostApi)

describe('Forum thread with many messages', () => {
  const post = (id: number) => ({
    id,
    author_name: 'Ann',
    content: `Message ${id}`,
    created_at: '2026-01-02T10:00:00Z',
    files: [],
    reactions: { likes: 0, dislikes: 0, emojis: {}, my: [] },
  })

  it('loads earlier messages above the latest ones until there are no more', async () => {
    const thread = { id: 1, title: 'Thread', likes_count: 0 }
    const getThread = vi.mocked(apiModule.getForumThreadApi)
    getThread.mockReset()
    getThread.mockResolvedValueOnce({ thread, posts: [post(3), post(4)], has_more: true } as never)
    getThread.mockResolvedValueOnce({ thread, posts: [post(1), post(2)], has_more: false } as never)
    renderWithProviders(
      <Routes>
        <Route path="/experience/forum/:id" element={<ForumThreadPage />} />
      </Routes>,
      { lang: 'en', route: '/experience/forum/1' }
    )
    expect(await screen.findByText('Message 4')).toBeInTheDocument()
    expect(screen.queryByText('Message 1')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show earlier messages' }))

    expect(await screen.findByText('Message 1')).toBeInTheDocument()
    expect(getThread).toHaveBeenLastCalledWith('1', { before: 3 })
    expect(screen.getAllByText(/^Message \d$/).map((el) => el.textContent)).toEqual(['Message 1', 'Message 2', 'Message 3', 'Message 4'])
    expect(screen.queryByRole('button', { name: 'Show earlier messages' })).not.toBeInTheDocument()
  })
})

describe('Forum post form', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'test-token')
    vi.spyOn(apiModule.api, 'get').mockResolvedValue({ data: { user: { id: 1, email: 'a@example.com', name: 'Ann' } } })
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.mocked(apiModule.getForumThreadApi).mockResolvedValue({ thread: { id: 1, title: 'Thread', likes_count: 0 }, posts: [] } as never)
    addForumPostApi.mockReset().mockResolvedValue({ postId: 5 })
  })

  async function fillForm() {
    // user-event does not know accept="*/*" and would drop the file
    const user = userEvent.setup({ applyAccept: false })
    const { container } = renderWithProviders(
      <Routes>
        <Route path="/experience/forum/:id" element={<ForumThreadPage />} />
      </Routes>,
      { lang: 'en', route: '/experience/forum/1' }
    )
    await user.type(await screen.findByPlaceholderText('Message text'), 'Hello')
    await user.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, new File(['x'], 'notes.txt', { type: 'text/plain' }))
    expect(screen.getByText(/notes\.txt/)).toBeInTheDocument()
    return user
  }

  it('is empty after a post is sent, with no files left in the picker', async () => {
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => expect(screen.getByPlaceholderText('Message text')).toHaveValue(''))
    expect(addForumPostApi.mock.calls[0][1].files).toHaveLength(1)
    expect(screen.queryByText(/notes\.txt/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  }, 30_000) // typing is slow on a busy machine

  it('keeps the text and the files when sending fails', async () => {
    addForumPostApi.mockRejectedValue(new Error('Network Error'))
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Message text')).toHaveValue('Hello')
    expect(screen.getByText(/notes\.txt/)).toBeInTheDocument()
  }, 30_000)
})
