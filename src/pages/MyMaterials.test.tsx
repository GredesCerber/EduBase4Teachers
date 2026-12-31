import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import MyMaterials from '@/pages/MyMaterials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMyMaterials: vi.fn(), createMaterial: vi.fn(), editMaterial: vi.fn(), uploadMainFiles: vi.fn(), uploadExtraFiles: vi.fn(), getMaterialFiles: vi.fn(), deleteAttachment: vi.fn(), deleteMainFile: vi.fn(), markAttachmentAsMain: vi.fn() }
})

const material = { id: 7, title: 'Fractions quiz', subject: 'Математика', grade: '5', type: 'Конспект', author_id: 1, created_at: '2026-01-01' }

beforeEach(() => {
  vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [] })
  vi.mocked(apiModule.createMaterial).mockReset().mockResolvedValue({ material })
  vi.mocked(apiModule.editMaterial).mockReset().mockResolvedValue({ material })
  vi.mocked(apiModule.uploadMainFiles).mockReset().mockResolvedValue({ files: [] })
  vi.mocked(apiModule.uploadExtraFiles).mockReset().mockResolvedValue({ files: [] })
  vi.mocked(apiModule.getMaterialFiles).mockResolvedValue({ files: [] })
})

afterEach(() => vi.restoreAllMocks())

describe('MyMaterials create form', () => {
  it('has one empty main and one empty extra file picker after saving', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const user = userEvent.setup()
    const { container } = renderWithProviders(<MyMaterials />, { lang: 'en' })
    const pickers = () => container.querySelectorAll<HTMLInputElement>('input[type="file"]')

    await user.type(screen.getByLabelText('Title'), 'Fractions quiz')
    await user.selectOptions(screen.getByLabelText('Subject'), 'Математика')
    await user.selectOptions(screen.getByLabelText('Grade'), '5')
    await user.selectOptions(screen.getByLabelText('Type'), 'Конспект')
    await user.upload(pickers()[0], new File(['a'], 'main.pdf', { type: 'application/pdf' }))
    await user.upload(pickers()[1], new File(['b'], 'extra.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Fractions quiz')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue(''))
    expect(screen.getAllByText('Main file (at least 1)')).toHaveLength(1)
    expect(screen.getAllByText('Additional files (optional)')).toHaveLength(1)
    expect(pickers()).toHaveLength(2)
    for (const input of pickers()) expect(input.files).toHaveLength(0)
    expect(screen.queryByText(/main\.pdf|extra\.pdf/)).not.toBeInTheDocument()
    expect(consoleError.mock.calls.filter((args) => String(args[0]).includes('same key'))).toEqual([])
  }, 30_000) // typing into the form is slow on a busy machine
})

describe('MyMaterials list', () => {
  it('says that the list could not be loaded instead of showing it as empty', async () => {
    vi.mocked(apiModule.getMyMaterials).mockRejectedValue(new Error('boom'))
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load materials')
    expect(screen.queryByText('No materials added yet')).not.toBeInTheDocument()
  })

  it('links downloads to the API when it is on another address', async () => {
    const baseURL = apiModule.api.defaults.baseURL
    apiModule.api.defaults.baseURL = 'https://api.example.com/api'
    try {
      vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [{ ...material, file_url: '/uploads/1_____a.pdf', file_name: 'a.pdf' }] })
      renderWithProviders(<MyMaterials />, { lang: 'en' })
      expect(await screen.findByRole('link', { name: 'a.pdf' })).toHaveAttribute('href', 'https://api.example.com/api/materials/7/download')
    } finally {
      apiModule.api.defaults.baseURL = baseURL
    }
  })
})

describe('MyMaterials edit dialog', () => {
  it('closes with Escape only while nothing was typed, and keeps Tab inside', async () => {
    vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [material] })
    const user = userEvent.setup()
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    const edit = await screen.findByRole('button', { name: 'Edit' })
    await user.click(edit)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(edit).toHaveFocus()

    await user.click(edit)
    const dialog = screen.getByRole('dialog')
    within(dialog).getByRole('button', { name: 'Save' }).focus()
    await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
    await user.type(within(dialog).getByLabelText('Title'), '!')
    await user.keyboard('{Escape}')
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Fractions quiz!')
  }, 30_000)
})

const pdf = (name: string) => new File(['x'], name, { type: 'application/pdf' })

async function fillCreateForm(mains: string[], extras: string[] = []) {
  const user = userEvent.setup()
  const view = renderWithProviders(<MyMaterials />, { lang: 'en' })
  const pickers = view.container.querySelectorAll<HTMLInputElement>('input[type="file"]')
  await user.type(screen.getByLabelText('Title'), 'Fractions quiz')
  await user.selectOptions(screen.getByLabelText('Subject'), 'Математика')
  await user.selectOptions(screen.getByLabelText('Grade'), '5')
  await user.selectOptions(screen.getByLabelText('Type'), 'Конспект')
  await user.upload(pickers[0], mains.map(pdf))
  if (extras.length) await user.upload(pickers[1], extras.map(pdf))
  return { user, ...view }
}

describe('MyMaterials failed saves', () => {
  it.each([
    ['additional main file', 'uploadMainFiles' as const, ['a.pdf', 'b.pdf'], [] as string[]],
    ['extra file', 'uploadExtraFiles' as const, ['a.pdf'], ['extra.pdf']],
  ])('lists the material once when an %s fails to upload', async (_name, fn, mains, extras) => {
    vi.mocked(apiModule[fn]).mockRejectedValue(new Error('Network Error'))
    const { user } = await fillCreateForm(mains, extras)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Fractions quiz')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('The material was saved, but some files were not uploaded')
    expect(screen.getByLabelText('Title')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(apiModule.createMaterial).toHaveBeenCalledTimes(1)
  }, 30_000)

  it('removes a file from the picker list too when "Remove" is clicked in the preview', async () => {
    const { user } = await fillCreateForm(['first.pdf', 'second.pdf'])
    expect(screen.getAllByText(/first\.pdf/)).toHaveLength(2)

    await user.click(screen.getAllByRole('button', { name: 'remove' })[0])

    expect(screen.queryByText(/first\.pdf/)).not.toBeInTheDocument()
    expect(screen.getAllByText(/second\.pdf/)).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'remove' }))
    expect(screen.queryByText(/second\.pdf/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  }, 30_000)

  it('hides the progress bar after a failed create', async () => {
    let fail!: (e: Error) => void
    vi.mocked(apiModule.createMaterial).mockImplementation((_data, onProgress) => {
      onProgress?.(40)
      return new Promise((_resolve, reject) => { fail = reject })
    })
    const { user } = await fillCreateForm(['a.pdf'])
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('progressbar')).toBeInTheDocument()

    fail(new Error('Network Error'))

    expect(await screen.findByText('Failed to upload the file')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  }, 30_000)

  async function openEditDialog() {
    vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [material] })
    const user = userEvent.setup()
    const view = renderWithProviders(<MyMaterials />, { lang: 'en' })
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = screen.getByText('Edit material').closest<HTMLElement>('.fixed')!
    return { user, dialog, ...view }
  }

  it('shows an error in the edit dialog when saving fails', async () => {
    vi.mocked(apiModule.editMaterial).mockRejectedValue(new Error('Network Error'))
    const { user, dialog } = await openEditDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Failed to save the changes')
  }, 30_000)

  it('does not upload the same main file again when a later upload step failed', async () => {
    vi.mocked(apiModule.uploadExtraFiles).mockRejectedValueOnce(new Error('Network Error'))
    const { user, dialog } = await openEditDialog()
    const pickers = dialog.querySelectorAll<HTMLInputElement>('input[type="file"]')
    await user.upload(pickers[0], pdf('main2.pdf'))
    await user.upload(pickers[1], pdf('extra.pdf'))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await within(dialog).findByRole('alert')
    expect(within(dialog).queryByRole('progressbar')).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByText('Edit material')).not.toBeInTheDocument())
    expect(apiModule.uploadMainFiles).toHaveBeenCalledTimes(1)
    expect(apiModule.uploadExtraFiles).toHaveBeenCalledTimes(2)
  }, 30_000)

  it('closes the edit dialog when only the file list refresh fails after saving', async () => {
    vi.mocked(apiModule.getMaterialFiles).mockRejectedValue(new Error('Network Error'))
    const { user, dialog } = await openEditDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByText('Edit material')).not.toBeInTheDocument())
  }, 30_000)
})

describe('MyMaterials while a save is running', () => {
  it('keeps the edit dialog open and takes no changes that the save would not contain', async () => {
    let finish!: () => void
    vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [material] })
    vi.mocked(apiModule.editMaterial).mockReturnValue(new Promise((_resolve, reject) => { finish = () => reject(new Error('boom')) }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog')
    const pickers = dialog.querySelectorAll<HTMLInputElement>('input[type="file"]')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    // Closed now, the dialog could not tell how the save ended, and the end of it would close the next one
    for (const name of ['Cancel', 'Close']) expect(within(dialog).getByRole('button', { name })).toBeDisabled()
    await user.click(dialog.parentElement!.querySelector('.absolute.inset-0')!)
    await user.keyboard('{Escape}')
    expect(dialog).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Title'), ' late')
    for (const picker of pickers) await user.upload(picker, pdf('late.pdf'))
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Fractions quiz')
    expect(within(dialog).queryByText(/late\.pdf/)).not.toBeInTheDocument()
    // Nothing to stop at in the dialog: Tab does not lead to the page behind it
    await user.tab()
    expect(screen.getByRole('button', { name: 'Edit' })).not.toHaveFocus()
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeDisabled()

    finish()
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Failed to save the changes')
    await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
    await user.type(within(dialog).getByLabelText('Title'), ' 2')
    await user.upload(pickers[0], pdf('more.pdf'))
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Fractions quiz 2')
    expect(within(dialog).getByText(/more\.pdf/)).toBeInTheDocument()
  }, 30_000)

  it('takes no changes in the form of a new material, which is emptied after the save', async () => {
    let finish!: () => void
    vi.mocked(apiModule.createMaterial).mockReturnValue(new Promise((resolve) => { finish = () => resolve({ material }) }))
    const { user, container } = await fillCreateForm(['a.pdf'])
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await user.type(screen.getByLabelText('Title'), ' late')
    await user.upload(container.querySelectorAll<HTMLInputElement>('input[type="file"]')[1], pdf('late.pdf'))
    expect(screen.getByLabelText('Title')).toHaveValue('Fractions quiz')
    expect(screen.queryByText(/late\.pdf/)).not.toBeInTheDocument()

    finish()
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue(''))
    await user.type(screen.getByLabelText('Title'), 'Next')
    expect(screen.getByLabelText('Title')).toHaveValue('Next')
  }, 30_000)
})

describe('MyMaterials files in the edit dialog', () => {
  const first = { id: 1, file_name: 'plan.pdf', file_url: '/uploads/1_____plan.pdf', is_main: 1 }
  const second = { id: 2, file_name: 'cards.pdf', file_url: '/uploads/2_____cards.pdf', is_main: 0 }
  const withFiles = { ...material, file_url: '/uploads/0_____main.pdf', file_name: 'main.pdf', attachments: [first, second] }

  beforeEach(() => {
    vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [withFiles] })
    vi.mocked(apiModule.deleteAttachment).mockReset().mockResolvedValue({ ok: true })
    vi.mocked(apiModule.deleteMainFile).mockReset().mockResolvedValue({ ok: true, material, files: [first, second] })
    vi.mocked(apiModule.markAttachmentAsMain).mockReset().mockResolvedValue({ ok: true, files: [first, { ...second, is_main: 1 }] })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(window, 'alert').mockImplementation(() => {})
  })

  async function openDialog() {
    const user = userEvent.setup()
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(screen.getByRole('dialog'))
    const row = (name: string) => within(dialog.getByText(new RegExp(name)).closest('li')!)
    return { user, dialog, row }
  }

  it('takes deleted files off the list even when the dialog is closed with Cancel', async () => {
    const { user, dialog, row } = await openDialog()
    for (const name of ['main.pdf', 'plan.pdf']) {
      await user.click(row(name).getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(dialog.queryByText(new RegExp(name))).not.toBeInTheDocument())
    }
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('link', { name: 'cards.pdf' })).toBeInTheDocument()
    for (const name of ['main.pdf', 'plan.pdf']) expect(screen.queryByText(name)).not.toBeInTheDocument()
  }, 30_000)

  it('keeps a new main file in the list when the dialog is closed with Cancel', async () => {
    const { user, dialog, row } = await openDialog()
    await user.click(row('cards.pdf').getByRole('button', { name: 'Make main' }))
    await waitFor(() => expect(dialog.queryByRole('button', { name: 'Make main' })).not.toBeInTheDocument())
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByText('cards.pdf')).toBeInTheDocument()
    expect(screen.queryByText('Additional files:')).not.toBeInTheDocument()
  }, 30_000)

  it('asks before it deletes any file', async () => {
    vi.mocked(window.confirm).mockReturnValue(false)
    const { user, row } = await openDialog()
    for (const name of ['main.pdf', 'plan.pdf', 'cards.pdf']) await user.click(row(name).getByRole('button', { name: 'Delete' }))
    expect(window.confirm).toHaveBeenCalledTimes(3)
    expect(apiModule.deleteMainFile).not.toHaveBeenCalled()
    expect(apiModule.deleteAttachment).not.toHaveBeenCalled()
  }, 30_000)

  it('says when a file could not be deleted or made the main one', async () => {
    vi.mocked(apiModule.deleteAttachment).mockRejectedValue(new Error('boom'))
    vi.mocked(apiModule.markAttachmentAsMain).mockRejectedValue(new Error('boom'))
    const { user, row } = await openDialog()
    await user.click(row('plan.pdf').getByRole('button', { name: 'Delete' }))
    await user.click(row('cards.pdf').getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(window.alert).toHaveBeenCalledTimes(2))
    expect(window.alert).toHaveBeenLastCalledWith('Failed to delete')
    await user.click(row('cards.pdf').getByRole('button', { name: 'Make main' }))
    await waitFor(() => expect(window.alert).toHaveBeenLastCalledWith('Failed to save the changes'))
    expect(row('cards.pdf').getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  }, 30_000)

  it('does not run Save and a file deletion at the same time', async () => {
    let finishDelete!: () => void
    let finishSave!: () => void
    vi.mocked(apiModule.deleteMainFile).mockReturnValue(new Promise((resolve) => { finishDelete = () => resolve({ ok: true, material, files: [first, second] }) }))
    vi.mocked(apiModule.editMaterial).mockReturnValue(new Promise((resolve) => { finishSave = () => resolve({ material }) }))
    vi.mocked(apiModule.getMaterialFiles).mockResolvedValue({ files: [first, second] })
    const { user, dialog, row } = await openDialog()

    await user.click(row('main.pdf').getByRole('button', { name: 'Delete' }))
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
    // Closed now, the dialog would leave the old list behind it
    for (const name of ['Cancel', 'Close']) expect(dialog.getByRole('button', { name })).toBeDisabled()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('dialog').querySelector('.absolute.inset-0')!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    finishDelete()
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled())

    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await user.click(row('plan.pdf').getByRole('button', { name: 'Delete' }))
    await user.click(row('cards.pdf').getByRole('button', { name: 'Make main' }))
    expect(apiModule.deleteAttachment).not.toHaveBeenCalled()
    expect(apiModule.markAttachmentAsMain).not.toHaveBeenCalled()
    finishSave()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByText('main.pdf')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'plan.pdf' })).toBeInTheDocument()
  }, 30_000)
})
