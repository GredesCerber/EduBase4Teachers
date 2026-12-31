import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import AdminMaterials from '@/pages/admin/AdminMaterials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMaterials: vi.fn(), deleteAttachment: vi.fn(), deleteMainFile: vi.fn() }
})

afterEach(() => vi.restoreAllMocks())

describe('AdminMaterials files in the edit dialog', () => {
  it('asks before deleting a file and takes it off the list even when the dialog is closed with Cancel', async () => {
    const plan = { id: 1, file_name: 'plan.pdf', file_url: '/uploads/1_____plan.pdf', is_main: 1 }
    const cards = { id: 2, file_name: 'cards.pdf', file_url: '/uploads/2_____cards.pdf', is_main: 0 }
    const material = { id: 7, title: 'Fractions quiz', subject: 'Математика', grade: '5', type: 'Конспект', author_id: 1, created_at: '2026-01-01', file_url: '/uploads/0_____main.pdf', file_name: 'main.pdf', attachments: [plan, cards] }
    vi.mocked(apiModule.getMaterials).mockResolvedValue({ materials: [material] })
    vi.mocked(apiModule.deleteMainFile).mockResolvedValue({ ok: true, material, files: [plan, cards] })
    vi.mocked(apiModule.deleteAttachment).mockResolvedValue({ ok: true })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<AdminMaterials />, { lang: 'en' })

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog'))
    for (const name of [/main\.pdf/, /plan\.pdf/]) {
      await user.click(within(dialog.getByText(name).closest('li')!).getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(dialog.queryByText(name)).not.toBeInTheDocument())
    }
    expect(confirm).toHaveBeenCalledTimes(2)
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('link', { name: 'cards.pdf' })).toBeInTheDocument()
    expect(screen.queryByText('main.pdf')).not.toBeInTheDocument()
    expect(screen.queryByText('plan.pdf')).not.toBeInTheDocument()
  }, 30_000)
})
