import { expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FileInput from '@/components/FileInput'
import { renderWithProviders } from '@/test/render'

it('leaves out an empty file, names it and keeps the others', async () => {
  const onSelect = vi.fn()
  const { container } = renderWithProviders(<FileInput multiple onSelect={onSelect} />, { lang: 'en' })
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  const good = new File(['x'], 'good.pdf')
  await userEvent.upload(input, [good, new File([], 'blank.pdf')])
  expect(onSelect).toHaveBeenLastCalledWith([good])
  expect(screen.getByRole('alert')).toHaveTextContent('blank.pdf')

  await userEvent.upload(input, [good])
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
