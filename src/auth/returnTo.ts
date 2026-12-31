import type { Location } from 'react-router-dom'

const AUTH_PAGES = ['/login', '/register']
const DEFAULT_PAGE = '/account/my'

/** Router state for a link to sign-in or sign-up: remembers the page the visitor is on. */
export function authLinkState(location: Location): { from?: string } {
  // Going from sign-in to sign-up and back keeps the page remembered first
  if (AUTH_PAGES.includes(location.pathname)) return { from: location.state?.from }
  return { from: location.pathname + location.search + location.hash }
}

/** Where to go after sign-in: the remembered page, or "My materials" when there is none or it is the home page. */
export function pageAfterAuth(location: Location): string {
  const from = location.state?.from
  return typeof from === 'string' && from !== '/' ? from : DEFAULT_PAGE
}
