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

// A file with the given size, without its content in memory
const sized = (name: string, size: number) => Object.defineProperty(new File(['x'], name), 'size', { value: size })

it.each([
  ['en', 'The file is too large (20 MB max)'],
  ['ru', 'Файл слишком большой (максимум 20 МБ)'],
] as const)('leaves out a file above 20 MB, names it and keeps the others (%s)', async (lang, text) => {
  const onSelect = vi.fn()
  const { container } = renderWithProviders(<FileInput multiple onSelect={onSelect} />, { lang })
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  const largest = sized('largest.pdf', 20 * 1024 * 1024)
  await userEvent.upload(input, [largest, sized('video.pdf', 20 * 1024 * 1024 + 1)])
  expect(onSelect).toHaveBeenLastCalledWith([largest])
  expect(screen.getByRole('alert')).toHaveTextContent(`video.pdf: ${text}`)

  await userEvent.upload(input, sized('video.pdf', 300 * 1024 * 1024))
  expect(onSelect).toHaveBeenCalledTimes(1)
  await userEvent.upload(input, [largest])
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('does not take more files than one request can hold and keeps the earlier choice', async () => {
  const onSelect = vi.fn()
  const { container } = renderWithProviders(<FileInput multiple onSelect={onSelect} />, { lang: 'en' })
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
  const files = Array.from({ length: 11 }, (_, i) => new File(['x'], `${i}.pdf`))
  await userEvent.upload(input, files.slice(0, 10))
  expect(onSelect).toHaveBeenLastCalledWith(files.slice(0, 10))
  await userEvent.upload(input, files)
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(screen.getAllByRole('listitem')).toHaveLength(10)
  expect(screen.getByRole('alert')).toHaveTextContent('Too many files')

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
