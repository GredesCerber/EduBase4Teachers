import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as apiModule from '@/api/axios'
import MaterialDialog from '@/components/MaterialDialog'
import { renderWithProviders } from '@/test/render'
import { toMaterial } from '@/utils/material'
import catalog from '../../shared/catalog.json'

const material = toMaterial({
  id: 5, title: 'Fractions', subject: catalog.subjects[0].value, grade: '5', type: catalog.types[0].value, created_at: '2026-12-01T10:00:00Z',
  file_url: '/uploads/a.pdf', file_name: 'a.pdf', mime_type: 'application/pdf',
  attachments: [{ id: 9, material_id: 5, file_url: '/uploads/b.png', file_name: 'b.png', mime_type: 'image/png', is_main: 0, created_at: '2026-12-01T10:00:00Z' }],
})

describe('MaterialDialog', () => {
  const onClose = vi.fn()
  beforeEach(() => {
    onClose.mockReset()
    vi.spyOn(apiModule, 'incrementView').mockResolvedValue({ ok: true })
    renderWithProviders(<MaterialDialog material={material} onClose={onClose} onViewed={() => {}} />)
  })

  it('Escape in a preview goes back to the details and to the button it was opened with', async () => {
    await userEvent.click(screen.getAllByRole('button', { name: 'Open' })[1])
    expect(screen.getByAltText('b.png')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: 'Open' })[1]).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('the close button of a preview closes the dialog', async () => {
    await userEvent.click(screen.getAllByRole('button', { name: 'Open' })[0])
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
