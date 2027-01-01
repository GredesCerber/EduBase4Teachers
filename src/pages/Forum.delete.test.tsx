import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import * as apiModule from '@/api/axios'
import { ForumThreadPage } from '@/pages/Forum'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getForumThreadApi: vi.fn(), deleteForumPostApi: vi.fn(), deleteForumThreadApi: vi.fn() }
})

const post = (id: number, user_id: number) => ({
  id, user_id, author_name: `User ${user_id}`, content: `Message ${id}`, created_at: '2026-01-02T10:00:00Z', files: [],
  reactions: { likes: 0, dislikes: 0, emojis: {}, my: [] },
})
const item = (text: string) => screen.getByText(text).closest('li')!

// The server sends is_admin as 0 or 1 when the page is loaded
async function open(user: { id: number; is_admin?: number } | null, has_more = false) {
  if (user) localStorage.setItem('token', 'test-token')
  vi.spyOn(apiModule.api, 'get').mockResolvedValue({ data: { user: { email: 'a@example.com', name: 'Ann', ...user } } })
  vi.mocked(apiModule.getForumThreadApi).mockReset().mockResolvedValue({ thread: { id: 1, user_id: 1, title: 'Thread' }, posts: [post(1, 1), post(2, 2)], has_more } as never)
  vi.mocked(apiModule.deleteForumPostApi).mockReset().mockResolvedValue(undefined)
  vi.mocked(apiModule.deleteForumThreadApi).mockReset().mockResolvedValue(undefined)
  renderWithProviders(
    <Routes>
      <Route path="/experience/forum" element={<p>All threads</p>} />
      <Route path="/experience/forum/:id" element={<ForumThreadPage />} />
    </Routes>,
    { lang: 'en', route: '/experience/forum/1' }
  )
  await screen.findByText('Message 2')
  if (user) await screen.findByRole('button', { name: 'Send' })
}

describe('Deleting on the forum', () => {
  afterEach(() => localStorage.clear())

  it('offers nothing to a guest', async () => {
    await open(null)
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
  })

  it('lets a user delete only an own message, after a question', async () => {
    await open({ id: 1, is_admin: 0 })
    expect(screen.queryByRole('button', { name: 'Delete thread' })).not.toBeInTheDocument()
    // Only the like is beside the link to the list, no stray "0"
    expect(screen.getByRole('button', { name: 'Likes: 0' }).parentElement).toHaveTextContent(/^All topics👍 0$/)
    expect(within(item('Message 2')).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()

    await userEvent.click(within(item('Message 1')).getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(apiModule.deleteForumPostApi).not.toHaveBeenCalled()

    await userEvent.click(within(item('Message 1')).getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('Message 1')).not.toBeInTheDocument())
    expect(apiModule.deleteForumPostApi).toHaveBeenCalledWith(1)
    expect(screen.getByText('Message 2')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the message and says so when the server refuses', async () => {
    await open({ id: 1, is_admin: 0 })
    vi.mocked(apiModule.deleteForumPostApi).mockRejectedValue(new Error('Network Error'))
    await userEvent.click(within(item('Message 1')).getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Message 1')).toBeInTheDocument()
  })

  it('lets an administrator delete any message and the thread', async () => {
    await open({ id: 9, is_admin: 1 })
    expect(within(item('Message 2')).getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete thread' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('All threads')).toBeInTheDocument()
    expect(apiModule.deleteForumThreadApi).toHaveBeenCalledWith(1)
  })

  const deleteMessage = async (text: string) => {
    await userEvent.click(within(item(text)).getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
  }
  const notFound = () => Object.assign(new Error('404'), { isAxiosError: true, response: { status: 404, data: { code: 'not_found' } } })

  it('clears a message or a thread that is already deleted in another tab', async () => {
    await open({ id: 9, is_admin: 1 })
    vi.mocked(apiModule.deleteForumPostApi).mockRejectedValue(notFound())
    vi.mocked(apiModule.deleteForumThreadApi).mockRejectedValue(notFound())
    await deleteMessage('Message 1')
    await waitFor(() => expect(screen.queryByText('Message 1')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Delete thread' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('All threads')).toBeInTheDocument()
  })

  it('does not bring a deleted message back with a late answer, and still shows earlier ones', async () => {
    await open({ id: 9, is_admin: 1 }, true)
    await deleteMessage('Message 1')
    await deleteMessage('Message 2')
    await waitFor(() => expect(screen.queryByText('Message 2')).not.toBeInTheDocument())
    expect(screen.queryByText('No messages yet')).not.toBeInTheDocument()

    // This answer was prepared before the deletion
    vi.mocked(apiModule.getForumThreadApi).mockResolvedValue({ thread: { id: 1, title: 'Thread' }, posts: [post(0, 2), post(2, 2)], has_more: false } as never)
    await userEvent.click(screen.getByRole('button', { name: 'Show earlier messages' }))
    expect(await screen.findByText('Message 0')).toBeInTheDocument()
    expect(screen.queryByText('Message 2')).not.toBeInTheDocument()
  })
})
