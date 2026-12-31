import { afterEach, describe, expect, it } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { api } from '@/api/axios'
import { AuthProvider, useAuth } from '@/auth/AuthContext'

const originalAdapter = api.defaults.adapter

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response = { data, status, statusText: String(status), headers: {}, config }
  if (status >= 400) {
    return Promise.reject(new AxiosError(`HTTP ${status}`, String(status), config, null, response))
  }
  return Promise.resolve(response)
}

/** Replace the HTTP layer; request/response interceptors of `api` still run. */
function mockServer(handler: (config: InternalAxiosRequestConfig) => { status: number; data?: unknown }) {
  const adapter: AxiosAdapter = (config) => {
    const { status, data } = handler(config)
    return respond(config, status, data ?? {})
  }
  api.defaults.adapter = adapter
}

afterEach(() => {
  api.defaults.adapter = originalAdapter
})

const alice = { id: 1, email: 'alice@example.com', name: 'Alice Test' }

let ctx: ReturnType<typeof useAuth>
function Probe() {
  ctx = useAuth()
  return (
    <div>
      <span data-testid="state">{ctx.loading ? 'loading' : ctx.user ? `user:${ctx.user.name}` : 'anonymous'}</span>
      <span data-testid="token">{ctx.token ?? 'none'}</span>
    </div>
  )
}

function renderAuth() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  )
}

describe('AuthContext', () => {
  it('logs in, stores the token and logs out', async () => {
    mockServer((c) => (c.url === '/auth/login' ? { status: 200, data: { user: alice, token: 'tok-1' } } : { status: 404 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))

    await act(async () => {
      await ctx.login('  Alice@Example.com ', 'secret1')
    })
    expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test')
    expect(localStorage.getItem('token')).toBe('tok-1')

    act(() => ctx.logout())
    expect(screen.getByTestId('state')).toHaveTextContent('anonymous')
    expect(screen.getByTestId('token')).toHaveTextContent('none')
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('sends a normalised email on login', async () => {
    let body: unknown
    mockServer((c) => {
      body = JSON.parse(String(c.data))
      return { status: 200, data: { user: alice, token: 't' } }
    })
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    await act(async () => {
      await ctx.login('  Alice@Example.com ', 'secret1')
    })
    expect(body).toEqual({ email: 'alice@example.com', password: 'secret1' })
  })

  it('sends the password exactly as typed on login and registration', async () => {
    const sent: string[] = []
    mockServer((c) => {
      sent.push(JSON.parse(String(c.data)).password)
      return { status: 200, data: { user: alice, token: 't' } }
    })
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    await act(async () => {
      await ctx.login('alice@example.com', ' secret1 ')
      await ctx.register('Alice Test', 'alice@example.com', ' secret1 ')
    })
    expect(sent).toEqual([' secret1 ', ' secret1 '])
  })

  it('restores the session from a stored token', async () => {
    localStorage.setItem('token', 'tok-2')
    mockServer((c) => (c.url === '/auth/me' && c.headers.Authorization === 'Bearer tok-2' ? { status: 200, data: { user: alice } } : { status: 401 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test'))
    expect(screen.getByTestId('token')).toHaveTextContent('tok-2')
  })

  it('drops a stale token when /auth/me answers 401 (token state is cleared too)', async () => {
    localStorage.setItem('token', 'expired')
    mockServer(() => ({ status: 401 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    expect(screen.getByTestId('token')).toHaveTextContent('none')
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('drops the token when its account no longer exists', async () => {
    localStorage.setItem('token', 'deleted-account')
    mockServer(() => ({ status: 404 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('keeps the token when /auth/me fails for another reason, so the next load restores the session', async () => {
    localStorage.setItem('token', 'tok-4')
    mockServer(() => ({ status: 500 }))
    const first = renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    expect(localStorage.getItem('token')).toBe('tok-4')
    first.unmount()

    mockServer(() => ({ status: 200, data: { user: alice } }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test'))
  })

  it('logs the user out when any authorised request gets 401', async () => {
    mockServer((c) => (c.url === '/auth/login' ? { status: 200, data: { user: alice, token: 'tok-3' } } : { status: 401 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('anonymous'))
    await act(async () => {
      await ctx.login('alice@example.com', 'secret1')
    })
    expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test')

    await act(async () => {
      await api.get('/materials/mine').catch(() => undefined)
    })
    expect(screen.getByTestId('state')).toHaveTextContent('anonymous')
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('does not treat a wrong-password 401 on the login request as a dead session', async () => {
    localStorage.setItem('token', 'old-but-valid')
    mockServer((c) => (c.url === '/auth/me' ? { status: 200, data: { user: alice } } : { status: 401 }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test'))

    await act(async () => {
      await expect(ctx.login('alice@example.com', 'wrong')).rejects.toBeTruthy()
    })
    // still logged in: the 401 from /auth/login must not fire the logout event
    expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test')
    expect(localStorage.getItem('token')).toBe('old-but-valid')
  })

  it('setUser updates the user shown to consumers', async () => {
    localStorage.setItem('token', 't')
    mockServer(() => ({ status: 200, data: { user: alice } }))
    renderAuth()
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Test'))
    act(() => ctx.setUser({ ...alice, name: 'Alice Renamed' }))
    expect(screen.getByTestId('state')).toHaveTextContent('user:Alice Renamed')
  })
})
