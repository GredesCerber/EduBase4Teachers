import type { Location } from 'react-router-dom'

const DEFAULT_PAGE = '/account/my'

// The router ignores letter case and a slash at the end
const isAuthPage = (pathname: string) => /^\/(login|register)\/*$/i.test(pathname)

/** Router state for a link to sign-in or sign-up: remembers the page the visitor is on. */
export function authLinkState(location: Location): { from?: string } {
  // Going from sign-in to sign-up and back keeps the page remembered first
  if (isAuthPage(location.pathname)) return { from: location.state?.from }
  // On the home page there is nothing to come back to
  if (location.pathname === '/') return {}
  return { from: location.pathname + location.search + location.hash }
}

/** Where to go after sign-in: the remembered page of this site, or "My materials". */
export function pageAfterAuth(location: Location): string {
  const from = location.state?.from
  // "//host" would mean another site
  return typeof from === 'string' && /^\/(?![\\/])/.test(from) ? from : DEFAULT_PAGE
}
