import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import AdminMaterials from '@/pages/admin/AdminMaterials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMaterials: vi.fn(), editMaterial: vi.fn(), getMaterialFiles: vi.fn(), deleteAttachment: vi.fn(), deleteMainFile: vi.fn() }
})

afterEach(() => vi.restoreAllMocks())

describe('AdminMaterials files in the edit dialog', () => {
  const plan = { id: 1, file_name: 'plan.pdf', file_url: '/uploads/1_____plan.pdf', is_main: 1 }
  const cards = { id: 2, file_name: 'cards.pdf', file_url: '/uploads/2_____cards.pdf', is_main: 0 }
  const material = { id: 7, title: 'Fractions quiz', subject: 'Математика', grade: '5', type: 'Конспект', author_id: 1, created_at: '2026-01-01', file_url: '/uploads/0_____main.pdf', file_name: 'main.pdf', attachments: [plan, cards] }

  it('asks before deleting a file and takes it off the list even when the dialog is closed with Cancel', async () => {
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

  it('does not run Save and a file deletion at the same time', async () => {
    let finishDelete!: () => void
    let finishSave!: () => void
    vi.mocked(apiModule.getMaterials).mockResolvedValue({ materials: [material] })
    vi.mocked(apiModule.deleteMainFile).mockReturnValue(new Promise((resolve) => { finishDelete = () => resolve({ ok: true, material, files: [plan, cards] }) }))
    vi.mocked(apiModule.deleteAttachment).mockReset()
    vi.mocked(apiModule.editMaterial).mockReturnValue(new Promise((resolve) => { finishSave = () => resolve({ material }) }))
    vi.mocked(apiModule.getMaterialFiles).mockResolvedValue({ files: [plan, cards] })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<AdminMaterials />, { lang: 'en' })

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog'))
    const remove = (name: RegExp) => user.click(within(dialog.getByText(name).closest('li')!).getByRole('button', { name: 'Delete' }))
    await remove(/main\.pdf/)
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
    for (const name of ['Cancel', 'Close']) expect(dialog.getByRole('button', { name })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    finishDelete()
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled())

    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await remove(/plan\.pdf/)
    expect(apiModule.deleteAttachment).not.toHaveBeenCalled()
    finishSave()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByText('main.pdf')).not.toBeInTheDocument()
  }, 30_000)

  it('keeps the dialog open while a save is running and takes no changes that the save would not contain', async () => {
    let finishSave!: () => void
    vi.mocked(apiModule.getMaterials).mockResolvedValue({ materials: [material] })
    vi.mocked(apiModule.editMaterial).mockReturnValue(new Promise((resolve) => { finishSave = () => resolve({ material }) }))
    vi.mocked(apiModule.getMaterialFiles).mockResolvedValue({ files: [plan, cards] })
    const user = userEvent.setup()
    renderWithProviders(<AdminMaterials />, { lang: 'en' })

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    for (const name of ['Cancel', 'Close']) expect(dialog.getByRole('button', { name })).toBeDisabled()
    await user.click(screen.getByRole('dialog').parentElement!.querySelector('.absolute.inset-0')!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.type(dialog.getByDisplayValue('Fractions quiz'), ' late')
    expect(dialog.getByDisplayValue('Fractions quiz')).toBeInTheDocument()

    finishSave()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  }, 30_000)

  it('shows a saved edit even when the files could not be read again', async () => {
    vi.mocked(apiModule.getMaterials).mockResolvedValue({ materials: [material] })
    vi.mocked(apiModule.editMaterial).mockResolvedValue({ material })
    vi.mocked(apiModule.getMaterialFiles).mockRejectedValue(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const user = userEvent.setup()
    renderWithProviders(<AdminMaterials />, { lang: 'en' })

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.type(dialog.getByDisplayValue('Fractions quiz'), ' 2')
    await user.click(dialog.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Fractions quiz 2')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'plan.pdf' })).toBeInTheDocument()
    expect(alert).not.toHaveBeenCalled()
  }, 30_000)
})
