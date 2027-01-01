import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import Materials from '@/pages/Materials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMaterials: vi.fn(), addFavorite: vi.fn(), incrementView: vi.fn(), getFavoriteMaterials: vi.fn().mockResolvedValue({ materials: [] }) }
})

const getMaterials = vi.mocked(apiModule.getMaterials)

function renderPage(lang: 'en' | 'ru' = 'ru') {
  return renderWithProviders(<Materials />, { lang })
}

const row = (id: number, title: string) => ({
  id,
  title,
  subject: 'Математика',
  grade: '5',
  type: 'Конспект',
  author_name: 'Тест Автор',
  author_id: 1,
  views: 3,
  downloads: 1,
  created_at: '2026-01-01',
})

describe('Materials page', () => {
  beforeEach(() => {
    getMaterials.mockReset()
  })

  it('renders the list returned by the API', async () => {
    getMaterials.mockResolvedValue({ materials: [row(1, 'Дроби в 5 классе'), row(2, 'Уравнения')] })
    renderPage()
    expect(await screen.findByText('Дроби в 5 классе')).toBeInTheDocument()
    expect(screen.getByText('Уравнения')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the empty state when there are no materials', async () => {
    getMaterials.mockResolvedValue({ materials: [] })
    renderPage()
    expect(await screen.findByText('Пока нет загруженных материалов')).toBeInTheDocument()
  })

  it('shows an error message when the API call fails', async () => {
    getMaterials.mockRejectedValue(new Error('Network Error'))
    renderPage()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не удалось загрузить материалы')
    expect(screen.queryByText('Пока нет загруженных материалов')).not.toBeInTheDocument()
  })

  it('ignores a stale response that arrives after newer filters', async () => {
    let resolveFirst!: (v: { materials: ReturnType<typeof row>[] }) => void
    getMaterials.mockImplementationOnce(() => new Promise((r) => { resolveFirst = r }))
    getMaterials.mockResolvedValue({ materials: [row(2, 'Свежий результат')] })

    renderPage()
    await waitFor(() => expect(getMaterials).toHaveBeenCalledTimes(1))
    expect(getMaterials).toHaveBeenCalledTimes(1)

    // changing the sort order triggers a second request that resolves first
    await userEvent.selectOptions(screen.getByLabelText(/Сортировка/), 'popular')
    await screen.findByText('Свежий результат')

    resolveFirst({ materials: [row(1, 'Устаревший результат')] })
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('Устаревший результат')).not.toBeInTheDocument()
    expect(screen.getByText('Свежий результат')).toBeInTheDocument()
  })

  it('shows English filter labels and the English empty state', async () => {
    getMaterials.mockResolvedValue({ materials: [] })
    renderPage('en')
    expect(await screen.findByText('No materials uploaded yet')).toBeInTheDocument()
    expect(screen.getByLabelText('Search by title')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Subject' })).toBeInTheDocument()
    expect(screen.getByLabelText('Sort by')).toBeInTheDocument()
    // Nothing is chosen yet, so there is nothing to reset
    expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument()
    expect(screen.queryByText('Пока нет загруженных материалов')).not.toBeInTheDocument()
  })

  it('shows subject and type labels in English for a Russian-valued row', async () => {
    getMaterials.mockResolvedValue({ materials: [row(1, 'Fractions')] })
    renderPage('en')
    const item = (await screen.findByText('Fractions')).closest('li')!
    expect(within(item).getByText('Mathematics · Grade 5 · Lesson notes')).toBeInTheDocument()
  })

  it('the list of subjects folds also when a subject from its end is chosen', async () => {
    getMaterials.mockResolvedValue({ materials: [] })
    renderWithProviders(<Materials />, { lang: 'en', route: `/materials?${new URLSearchParams({ subject: 'Астрономия' })}` })
    const list = await screen.findByRole('group', { name: 'Subject' })
    const count = () => within(list).getAllByRole('listitem').length
    const folded = count()
    expect(within(list).getByRole('button', { name: 'Astronomy' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(list).getByRole('button', { name: 'Show all subjects' }))
    expect(count()).toBeGreaterThan(folded)
    await userEvent.click(within(list).getByRole('button', { name: 'Show fewer' }))
    expect(count()).toBe(folded)
  })

  it('sends the canonical Russian value of a subject chosen in English', async () => {
    getMaterials.mockResolvedValue({ materials: [] })
    renderPage('en')
    await screen.findByText('No materials uploaded yet')
    await userEvent.click(screen.getByRole('button', { name: 'Mathematics' }))
    await waitFor(() => expect(getMaterials).toHaveBeenLastCalledWith(expect.objectContaining({ subject: 'Математика' })))
    expect(screen.getByRole('button', { name: 'Mathematics' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
    await waitFor(() => expect(getMaterials).toHaveBeenLastCalledWith(expect.objectContaining({ subject: '' })))
  })

  it('takes the filters from the address and ignores unknown values', async () => {
    getMaterials.mockResolvedValue({ materials: [] })
    const query = new URLSearchParams({ q: 'plan', grade: '7', type: 'Конспект', subject: 'Nope', page: '2' })
    renderWithProviders(<Materials />, { lang: 'en', route: `/materials?${query}` })
    await waitFor(() => expect(getMaterials).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'plan', grade: '7', type: 'Конспект', subject: '', offset: 20 })))
    expect(screen.getByLabelText('Search by title')).toHaveValue('plan')
    expect(screen.getByRole('button', { name: 'Grade 7' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sends one favorite request when the star is clicked again before the reply', async () => {
    localStorage.setItem('token', 'test-token')
    vi.spyOn(apiModule.api, 'get').mockResolvedValue({ data: { user: { id: 2, email: 'a@b.c', name: 'Reader' } } })
    let reply!: (v: { ok: boolean }) => void
    const add = vi.mocked(apiModule.addFavorite).mockImplementation(() => new Promise((r) => { reply = r }))
    getMaterials.mockResolvedValue({ materials: [row(1, 'Fractions')] })
    renderPage('en')
    const user = userEvent.setup()
    const star = await screen.findByTitle('Save')

    await user.click(star)
    await user.click(star)
    expect(add).toHaveBeenCalledTimes(1)

    reply({ ok: true })
    await waitFor(() => expect(star).toHaveAttribute('aria-pressed', 'true'))
  })

  it('counts a view of the material when a preview opens', async () => {
    const incrementView = vi.mocked(apiModule.incrementView).mockReset().mockResolvedValue({ ok: true })
    const file = { file_url: '/uploads/1_____plan.pdf', file_name: 'plan.pdf', mime_type: 'application/pdf' }
    getMaterials.mockResolvedValue({ materials: [{ ...row(1, 'Fractions'), ...file }, row(2, 'Equations')] })
    renderPage('en')
    await screen.findByText('Fractions')
    expect(screen.getAllByText(/3 views/)).toHaveLength(2)
    expect(incrementView).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Fractions' }))
    expect(incrementView).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    expect(screen.getByTitle('plan.pdf')).toHaveAttribute('src', '/uploads/1_____plan.pdf')
    expect(await screen.findByText(/4 views/)).toBeInTheDocument()
    expect(screen.getAllByText(/3 views/)).toHaveLength(1)
    expect(incrementView).toHaveBeenCalledTimes(1)
    expect(incrementView).toHaveBeenCalledWith('1')
  })

  it('opens the preview also when the view cannot be counted', async () => {
    vi.mocked(apiModule.incrementView).mockReset().mockRejectedValue(new Error('Network Error'))
    const file = { file_url: '/uploads/1_____plan.pdf', file_name: 'plan.pdf', mime_type: 'application/pdf' }
    getMaterials.mockResolvedValue({ materials: [{ ...row(1, 'Fractions'), ...file }] })
    renderPage('en')
    await userEvent.click(await screen.findByRole('button', { name: 'Fractions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByTitle('plan.pdf')).toBeInTheDocument()
    expect(screen.getByText(/3 views/)).toBeInTheDocument()
  })
})
