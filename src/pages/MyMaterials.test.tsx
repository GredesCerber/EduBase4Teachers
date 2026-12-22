import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import MyMaterials from '@/pages/MyMaterials'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMyMaterials: vi.fn(), createMaterial: vi.fn(), uploadExtraFiles: vi.fn(), getMaterialFiles: vi.fn() }
})

const material = { id: 7, title: 'Fractions quiz', subject: 'Математика', grade: '5', type: 'Конспект', author_id: 1, created_at: '2026-01-01' }

beforeEach(() => {
  vi.mocked(apiModule.getMyMaterials).mockResolvedValue({ materials: [] })
  vi.mocked(apiModule.createMaterial).mockResolvedValue({ material })
  vi.mocked(apiModule.uploadExtraFiles).mockResolvedValue({ files: [] })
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
