import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { api } from '@/api/axios'
import MyMaterials from '@/pages/MyMaterials'
import Settings from '@/pages/Settings'
import { renderWithProviders } from '@/test/render'

vi.mock('@/api/axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/axios')>()
  return { ...actual, getMyMaterials: vi.fn().mockResolvedValue({ materials: [] }) }
})

const originalAdapter = api.defaults.adapter
const user = { id: 1, email: 'teacher@example.com', name: 'Ivanov Ivan Ivanovich' }

beforeEach(() => {
  localStorage.setItem('token', 'tok')
  api.defaults.adapter = (config) =>
    Promise.resolve({ data: { user }, status: 200, statusText: 'OK', headers: {}, config })
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
  localStorage.clear()
})

describe('account pages i18n', () => {
  it('MyMaterials in English', async () => {
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    expect(await screen.findByText('Add material')).toBeInTheDocument()
    expect(screen.getByText('No materials added yet')).toBeInTheDocument()
  })

  it('MyMaterials in Russian', async () => {
    renderWithProviders(<MyMaterials />, { lang: 'ru' })
    expect(await screen.findByText('Добавить материал')).toBeInTheDocument()
    expect(screen.getByText('Пока нет добавленных материалов')).toBeInTheDocument()
  })

  it('shows translated subject labels but submits the canonical Russian value', () => {
    renderWithProviders(<MyMaterials />, { lang: 'en' })
    const option = screen.getByRole('option', { name: 'Mathematics' }) as HTMLOptionElement
    expect(option.value).toBe('Математика')
    const grade = screen.getAllByRole('option', { name: 'Grade 5' })[0] as HTMLOptionElement
    expect(grade.value).toBe('5')
  })

  it('Settings in English', async () => {
    renderWithProviders(<Settings />, { lang: 'en' })
    expect(screen.getByText('Profile settings')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Change password' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByDisplayValue('teacher@example.com')).toBeInTheDocument())
  })

  it('Settings in Russian', () => {
    renderWithProviders(<Settings />, { lang: 'ru' })
    expect(screen.getByText('Настройки профиля')).toBeInTheDocument()
    expect(screen.getByText('Смена пароля')).toBeInTheDocument()
  })
})
