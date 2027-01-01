import type { DemoApi } from './api'

function save(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}

/**
 * Download links lead to the server, which the demo does not have: a click on one saves the file from the browser.
 * Returns a function that stops it.
 */
export function serveDownloads(api: DemoApi) {
  const onClick = (e: MouseEvent) => {
    // Any button but the right one, which opens a menu
    const link = e.button < 2 && e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link || link.download) return
    const [, kind, id] = /^\/api\/(materials|files)\/(\d+)\/download$/.exec(link.pathname) ?? []
    if (kind) {
      e.preventDefault()
      const file = api.download(kind as 'materials' | 'files', Number(id))
      if (file) save(file.url, file.name)
      return
    }
    // The browser would save a forum file it cannot show under a random name
    const name = api.attachmentName(link.href)
    if (name) {
      e.preventDefault()
      save(link.href, name)
    }
  }
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)
  return () => {
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('auxclick', onClick, true)
  }
}
