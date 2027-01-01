import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import SavedMaterials from '@/pages/SavedMaterials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getFavoriteMaterials: vi.fn(), removeFavorite: vi.fn() }
})

const saved = { id: 7, title: 'Fractions quiz', subject: 'Математика', grade: '5', type: 'Конспект', link: 'www.example.com/doc', created_at: '2026-01-01' }

describe('SavedMaterials', () => {
  beforeEach(() => {
    vi.mocked(apiModule.getFavoriteMaterials).mockReset().mockResolvedValue({ materials: [saved] })
    vi.mocked(apiModule.removeFavorite).mockReset().mockResolvedValue({ ok: true })
  })

  it('shows a load error instead of an empty list', async () => {
    vi.mocked(apiModule.getFavoriteMaterials).mockRejectedValue(new Error('Network Error'))
    renderWithProviders(<SavedMaterials />, { lang: 'en' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText(/Nothing saved yet/)).not.toBeInTheDocument()
  })

  it('opens a link written without https:// on its own site', async () => {
    renderWithProviders(<SavedMaterials />, { lang: 'en' })
    await userEvent.click(await screen.findByRole('button', { name: 'Fractions quiz' }))
    expect(screen.getByRole('link', { name: 'www.example.com/doc' })).toHaveAttribute('href', 'https://www.example.com/doc')
  })

  it('keeps the material in the list when the server did not remove it', async () => {
    vi.mocked(apiModule.removeFavorite).mockRejectedValue(new Error('Network Error'))
    const user = userEvent.setup()
    renderWithProviders(<SavedMaterials />, { lang: 'en' })
    await screen.findByText('Fractions quiz')
    await user.click(screen.getByRole('button', { pressed: true }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Fractions quiz')).toBeInTheDocument()
  })
})
