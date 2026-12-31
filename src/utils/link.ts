/** Address for a link typed by a user: without a scheme ("www.example.com") the browser would open it inside this site. */
export function externalUrl(link: string) {
  const url = link.trim()
  // A digit after the colon is a port ("example.com:8080"), not the end of a scheme
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(url)) return url
  return `https://${url.replace(/^\/+/, '')}`
}
