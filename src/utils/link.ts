/** Address for a link typed by a user: without a scheme ("www.example.com") the browser would open it inside this site. */
export function externalUrl(link: string) {
  const url = link.trim()
  // "example.com:8080" is a host with a port, not a scheme
  const hasPort = /^(localhost|[^:/]+\.[^:/]+):\d/i.test(url)
  if (!hasPort && /^[a-z][a-z0-9+.-]*:/i.test(url)) return url
  return `https://${url.replace(/^\/+/, '')}`
}
