import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import Modal from '@/components/Modal'
import Materials from '@/pages/Materials'
import Register from '@/pages/Register'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMaterials: vi.fn() }
})

function Preview() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Preview</button>
      <Modal open={open} title="file.pdf" onClose={() => setOpen(false)}>content</Modal>
    </>
  )
}

describe('usability', () => {
  beforeEach(() => {
    vi.mocked(apiModule.getMaterials).mockReset().mockResolvedValue({ materials: [], total: 0 } as never)
  })

  it('a dialog takes the focus, closes with Escape and gives the focus back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Preview />, { lang: 'en' })
    await user.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByRole('dialog', { name: 'file.pdf' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByText('content')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Preview' })).toHaveFocus()
  })

  it('every sign-up field keeps a visible label', () => {
    renderWithProviders(<Register />, { lang: 'en' })
    for (const label of ['Last name', 'First name', 'Patronymic (optional)', 'Email', 'Password', 'Repeat password']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it('an empty search result is not called an empty catalogue', async () => {
    renderWithProviders(<Materials />, { lang: 'en' })
    expect(await screen.findByText('No materials uploaded yet')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Search by title'), 'zzz')
    expect(await screen.findByText(/Nothing found/)).toBeInTheDocument()
  })
})
