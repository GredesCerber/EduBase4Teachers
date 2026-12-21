import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api } from '@/api/axios'
import Home from '@/pages/Home'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import NotFound from '@/pages/NotFound'
import { renderWithProviders } from '@/test/render'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('pages i18n', () => {
  it.each([
    ['en', 'Browse materials'],
    ['ru', 'Перейти к материалам'],
  ] as const)('Home in %s', (lang, text) => {
    renderWithProviders(<Home />, { lang })
    expect(screen.getByRole('link', { name: text })).toBeInTheDocument()
  })

  it.each([
    ['en', 'Sign in', 'Password'],
    ['ru', 'Вход', 'Пароль'],
  ] as const)('Login in %s', (lang, heading, placeholder) => {
    renderWithProviders(<Login />, { lang })
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(placeholder)).toBeInTheDocument()
  })

  it.each([
    ['en', 'Create account'],
    ['ru', 'Создать аккаунт'],
  ] as const)('Register in %s', (lang, button) => {
    renderWithProviders(<Register />, { lang })
    expect(screen.getByRole('button', { name: button })).toBeInTheDocument()
  })

  it.each([
    ['en', '404 — Page not found'],
    ['ru', '404 — Страница не найдена'],
  ] as const)('NotFound in %s', (lang, heading) => {
    renderWithProviders(<NotFound />, { lang })
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it('Login shows the translated invalid_credentials error in English', async () => {
    vi.spyOn(api, 'post').mockRejectedValue({
      isAxiosError: true,
      response: { status: 401, data: { code: 'invalid_credentials' } },
    })
    renderWithProviders(<Login />, { lang: 'en' })
    await userEvent.type(screen.getByPlaceholderText('Email'), 'a@b.c')
    await userEvent.type(screen.getByPlaceholderText('Password'), 'secret1')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(screen.getByText('Wrong email or password')).toBeInTheDocument())
  })
})
