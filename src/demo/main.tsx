// Entry of the demo build (`npm run build:demo`), in place of src/main.tsx: the same site over an API in the browser.
// The ordinary build starts from src/main.tsx and contains nothing of this folder.
import { api } from '@/api/axios'
import { detectLang } from '@/i18n/lang'
import { renderApp } from '@/renderApp'
import { demoAdapter } from './adapter'
import { createDemoApi } from './api'
import DemoSite from './DemoSite'
import { serveDownloads } from './downloads'
import { openStore } from './store'

openStore().then((store) => {
  const demo = createDemoApi(store, detectLang)
  api.defaults.baseURL = '/api'
  api.defaults.adapter = demoAdapter(demo)
  serveDownloads(demo)
  const reset = async () => {
    await store.run(store.clear)
    localStorage.removeItem('token')
    window.location.assign(import.meta.env.BASE_URL)
  }
  renderApp(<DemoSite onReset={reset} />)
})
