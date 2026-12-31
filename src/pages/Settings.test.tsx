import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { Route, Routes } from 'react-router-dom'
import { api } from '@/api/axios'
import ProtectedRoute from '@/auth/ProtectedRoute'
import Settings from '@/pages/Settings'
import { renderWithProviders } from '@/test/render'

const originalAdapter = api.defaults.adapter
const user = { id: 1, email: 'teacher@example.com', name: 'Ivanov Ivan Ivanovich' }

/** Answers /auth/me with the user and change-password with 401 and the given code. */
function mockServer(code: string) {
  api.defaults.adapter = (config) => {
    if (config.url === '/auth/me') {
      return Promise.resolve({ data: { user }, status: 200, statusText: 'OK', headers: {}, config })
    }
    const response = { data: { code, message: code }, status: 401, statusText: 'Unauthorized', headers: {}, config }
    return Promise.reject(new AxiosError('HTTP 401', 'ERR_BAD_REQUEST', config, null, response))
  }
}

async function submitPasswordForm() {
  const actor = userEvent.setup()
  renderWithProviders(
    <Routes>
      <Route element={<ProtectedRoute />}>
        <Route path="/account/settings" element={<Settings />} />
      </Route>
      <Route path="/login" element={<div>Login page</div>} />
    </Routes>,
    { lang: 'en', route: '/account/settings' }
  )
  await actor.type(await screen.findByLabelText('Current password'), 'mistyped')
  await actor.type(screen.getByLabelText('New password'), 'another1')
  await actor.type(screen.getByLabelText('Repeat new password'), 'another1')
  await actor.click(screen.getByRole('button', { name: 'Change password' }))
}

describe('Settings: change password', () => {
  beforeEach(() => localStorage.setItem('token', 'tok'))
  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('says that the current password is wrong and keeps the user signed in', async () => {
    mockServer('wrong_current_password')
    await submitPasswordForm()

    await waitFor(() => expect(screen.getAllByText('Current password is incorrect').length).toBeGreaterThan(0))
    expect(screen.queryByText('Login page')).not.toBeInTheDocument()
    expect(localStorage.getItem('token')).toBe('tok')
  }, 30_000) // typing is slow on a busy machine

  it('still signs the user out when the session is over', async () => {
    mockServer('unauthorized')
    await submitPasswordForm()

    expect(await screen.findByText('Login page')).toBeInTheDocument()
    expect(localStorage.getItem('token')).toBeNull()
  }, 30_000)
})
