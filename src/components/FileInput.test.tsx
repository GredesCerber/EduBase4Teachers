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

it('keeps the files chosen before when only an empty one is picked', async () => {
  const onSelect = vi.fn()
  const { container } = renderWithProviders(<FileInput onSelect={onSelect} />, { lang: 'en' })
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  await userEvent.upload(input, new File(['x'], 'good.pdf'))
  await userEvent.upload(input, new File([], 'blank.pdf'))
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('listitem')).toHaveTextContent('good.pdf')
  expect(screen.getByRole('alert')).toHaveTextContent('blank.pdf')

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
