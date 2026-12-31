import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import * as apiModule from '@/api/axios'
import Forum, { ForumThreadPage } from '@/pages/Forum'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getForumThreadApi: vi.fn(), addForumPostApi: vi.fn(), listForumThreads: vi.fn(), createForumThreadApi: vi.fn() }
})

const pages = (
  <Routes>
    <Route path="/experience/forum" element={<Forum />} />
    <Route path="/experience/forum/:id" element={<ForumThreadPage />} />
  </Routes>
)

describe('Forum: a second click while the first request is on its way', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'test-token')
    vi.spyOn(apiModule.api, 'get').mockResolvedValue({ data: { user: { id: 1, email: 'a@example.com', name: 'Ann' } } })
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.mocked(apiModule.listForumThreads).mockResolvedValue({ threads: [] })
    vi.mocked(apiModule.getForumThreadApi).mockResolvedValue({ thread: { id: 1, title: 'Thread', likes_count: 0 }, posts: [] } as never)
  })

  it('sends one message, and the next one can be sent afterwards', async () => {
    let finish = () => {}
    const send = vi.mocked(apiModule.addForumPostApi).mockReset().mockImplementation(() => new Promise((resolve) => { finish = () => resolve({ postId: 5 }) }))
    renderWithProviders(pages, { lang: 'en', route: '/experience/forum/1' })
    const text = await screen.findByPlaceholderText('Message text')
    const button = screen.getByRole('button', { name: 'Send' })
    fireEvent.change(text, { target: { value: 'Hello' } })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(send).toHaveBeenCalledTimes(1)

    finish()
    await waitFor(() => expect(text).toHaveValue(''))
    // The page scrolls down a moment later; without this wait the timer can outlive the test
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalled())
    fireEvent.change(text, { target: { value: 'Again' } })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('clears the note about an empty file once the message is sent', async () => {
    vi.mocked(apiModule.addForumPostApi).mockReset().mockResolvedValue({ postId: 5 } as never)
    const { container } = renderWithProviders(pages, { lang: 'en', route: '/experience/forum/1' })
    const text = await screen.findByPlaceholderText('Message text')
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [new File([], 'blank.pdf')] } })
    expect(screen.getByRole('alert')).toHaveTextContent('blank.pdf')
    fireEvent.change(text, { target: { value: 'Hello' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    // The page scrolls down a moment later; without this wait the timer can outlive the test
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalled())
  })

  it('creates one thread', async () => {
    const create = vi.mocked(apiModule.createForumThreadApi).mockReset().mockImplementation(() => new Promise(() => {}))
    renderWithProviders(pages, { lang: 'en', route: '/experience/forum' })
    const button = await screen.findByRole('button', { name: 'Create' })
    fireEvent.change(button.closest('form')!.querySelector('input')!, { target: { value: 'New thread' } })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(create).toHaveBeenCalledTimes(1)
  })
})
