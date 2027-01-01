import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import App from '@/App'
import catalog from '../shared/catalog.json'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMaterials: vi.fn(), listForumThreads: vi.fn(), getInformNews: vi.fn() }
})

const getMaterials = vi.mocked(apiModule.getMaterials)

beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  getMaterials.mockReset().mockResolvedValue({ materials: [] })
  vi.mocked(apiModule.listForumThreads).mockResolvedValue({ threads: [] })
})

describe('addresses of the former sections', () => {
  it.each([
    ['/materials/notes', 'Lesson notes'],
    ['/materials/presentations', 'Presentation'],
    ['/materials/programs', 'Curriculum'],
  ])('%s opens the catalogue filtered by "%s"', async (route, label) => {
    renderWithProviders(<App />, { route })
    expect(await screen.findByRole('heading', { level: 1, name: 'Materials' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true')
    const type = catalog.types.find((t) => t.en === label)!.value
    await waitFor(() => expect(getMaterials).toHaveBeenLastCalledWith(expect.objectContaining({ type })))
  })

  it('/experience/best-practices opens the forum', async () => {
    renderWithProviders(<App />, { route: '/experience/best-practices' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Forum' })).toBeInTheDocument()
  })
})

describe('links of the home page', () => {
  it('all lead to real pages', async () => {
    const { container, unmount } = renderWithProviders(<App />)
    await screen.findByRole('heading', { level: 1 })
    const links = [...container.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!)
    expect(links).toContain('/materials?grade=11')
    unmount()
    for (const route of new Set(links.map((l) => l.split('?')[0]))) {
      const page = renderWithProviders(<App />, { route })
      await screen.findByRole('heading', { level: 1 })
      expect(screen.queryByRole('heading', { name: 'Page not found' })).not.toBeInTheDocument()
      page.unmount()
    }
  })
})

describe('scrolling', () => {
  it('a filter keeps the place on the page, a new page starts at its top', async () => {
    renderWithProviders(<App />, { route: '/materials' })
    await userEvent.click(await screen.findByRole('button', { name: 'Grade 5' }))
    await userEvent.click(screen.getByRole('button', { name: 'Grade 6' }))
    expect(window.scrollTo).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByRole('link', { name: 'Forum' })[0])
    await screen.findByRole('heading', { level: 1, name: 'Forum' })
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })
})
