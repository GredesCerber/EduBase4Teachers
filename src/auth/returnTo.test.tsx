import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { api } from '@/api/axios'
import AdminRoute from '@/auth/AdminRoute'
import ProtectedRoute from '@/auth/ProtectedRoute'
import Header from '@/components/Header'
import LoginHint from '@/components/LoginHint'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import { renderWithProviders } from '@/test/render'

function Where() {
  const location = useLocation()
  return <output>{location.pathname + location.search}</output>
}

const open = (route: string) =>
  renderWithProviders(
    <>
      <Where />
      <Header />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/experience/forum/:id" element={<main><LoginHint text="Log in to post messages." /></main>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/account/*" element={<p>private</p>} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin/materials" element={<p>admin</p>} />
        </Route>
        <Route path="*" element={<p>public</p>} />
      </Routes>
    </>,
    { lang: 'en', route }
  )
// The name in the header appears a moment before the page changes
const expectPage = (page: string) => waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(new RegExp(`^${page.replace('?', '\\?')}$`)))

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Email'), 'a@b.c')
  await userEvent.type(screen.getByLabelText('Password'), 'secret1')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findAllByText('Anna')
}

beforeEach(() => {
  vi.spyOn(api, 'post').mockResolvedValue({ data: { user: { id: 1, name: 'Anna', email: 'a@b.c' }, token: 't' } })
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('returns a guest to the forum thread after sign-in', async () => {
  open('/experience/forum/5')
  await userEvent.click(screen.getByRole('main').querySelector('a[href="/login"]')!)
  await signIn()
  await expectPage('/experience/forum/5')
})

it('returns there also after going through sign-up', async () => {
  open('/experience/forum/5')
  await userEvent.click(screen.getByRole('main').querySelector('a[href="/login"]')!)
  await userEvent.click(document.querySelector('p a[href="/register"]')!)
  for (const [label, value] of [['Last name', 'B'], ['First name', 'Anna'], ['Email', 'a@b.c'], ['Password', 'secret1'], ['Repeat password', 'secret1']]) {
    await userEvent.type(screen.getByLabelText(label), value)
  }
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await screen.findAllByText('Anna')
  await expectPage('/experience/forum/5')
})

it('opens the private page that asked for sign-in', async () => {
  open('/account/saved')
  await signIn()
  await expectPage('/account/saved')
})

it('returns to a public page after the sign-in link in the header', async () => {
  open('/materials?page=2')
  await userEvent.click(screen.getAllByRole('link', { name: 'Log in' })[0])
  await signIn()
  await expectPage('/materials?page=2')
})

it.each(['/', '/?utm=1', '/login/', '//example.com/x'])('opens "My materials" after sign-in from %s', async (route) => {
  open(route)
  await userEvent.click(screen.getAllByRole('link', { name: 'Log in' })[0])
  await signIn()
  await expectPage('/account/my')
})

it('asks a guest to sign in for an admin page and returns there', async () => {
  vi.mocked(api.post).mockResolvedValue({ data: { user: { id: 1, name: 'Anna', email: 'a@b.c', is_admin: true }, token: 't' } })
  open('/admin/materials')
  await signIn()
  await expectPage('/admin/materials')
})
