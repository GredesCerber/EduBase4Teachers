import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { api, AUTH_UNAUTHORIZED_EVENT } from '@/api/axios'

export type User = { id: number; email: string; name: string; is_admin?: boolean }

type AuthCtx = {
  user: User | null
  token: string | null
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
  /** Replace the current user (e.g. after a profile update). */
  setUser: (user: User) => void
  loading: boolean
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const t = localStorage.getItem('token')
    if (!t) {
      setLoading(false)
      return
    }
    let cancelled = false
    setToken(t)
    api
      .get('/auth/me')
      .then((res) => {
        if (!cancelled) setUser(res.data.user)
      })
      .catch((e) => {
        // Only a rejected token is of no use. After a network or server error it may work on the next load.
        const status = isAxiosError(e) ? e.response?.status : undefined
        if (status !== 401 && status !== 404) return
        localStorage.removeItem('token')
        if (!cancelled) {
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // The API client fires this event when a request with a token gets 401.
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
      setToken(null)
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const payload = { email: String(email).trim().toLowerCase(), password }
    const res = await api.post('/auth/login', payload)
    setUser(res.data.user)
    setToken(res.data.token)
    localStorage.setItem('token', res.data.token)
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const payload = { name: String(name).trim(), email: String(email).trim().toLowerCase(), password }
    const res = await api.post('/auth/register', payload)
    setUser(res.data.user)
    setToken(res.data.token)
    localStorage.setItem('token', res.data.token)
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    setToken(null)
    localStorage.removeItem('token')
  }, [])

  const value = useMemo<AuthCtx>(
    () => ({ user, token, login, register, logout, setUser, loading }),
    [user, token, login, register, logout, loading]
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
