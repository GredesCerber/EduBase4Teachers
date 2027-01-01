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
  const linkOf = (e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
    const [, kind, id] = /^\/api\/(materials|files)\/(\d+)\/download$/.exec(link?.pathname ?? '') ?? []
    return { link, kind: kind as 'materials' | 'files' | undefined, id: Number(id) }
  }
  const onClick = (e: MouseEvent) => {
    const { link, kind, id } = linkOf(e)
    // The right button opens a menu
    if (!link || link.download || e.button === 2) return
    if (kind) {
      e.preventDefault()
      const file = api.file(kind, id)
      if (!file) return
      save(file.url, file.name)
      void api.countDownload(kind, id)
      return
    }
    // The browser would save a forum file it cannot show under a random name
    const name = api.attachmentName(link.href)
    if (name) {
      e.preventDefault()
      save(link.href, name)
    }
  }
  // "Open in a new tab" and "Save link as" take the address when the menu opens: it is then the one of the file
  const onMenu = (e: MouseEvent) => {
    const { link, kind, id } = linkOf(e)
    const file = link && kind ? api.file(kind, id) : null
    if (!link || !file) return
    const address = link.getAttribute('href')!
    link.href = file.url
    const shown = link.href
    setTimeout(() => {
      if (link.href === shown) link.setAttribute('href', address)
    }, 500)
  }
  document.addEventListener('contextmenu', onMenu, true)
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)
  return () => {
    document.removeEventListener('contextmenu', onMenu, true)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('auxclick', onClick, true)
  }
}
