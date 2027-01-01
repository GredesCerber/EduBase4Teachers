// Entry of the demo build (`npm run build:demo`), in place of src/main.tsx: the same site over an API in the browser.
// The ordinary build starts from src/main.tsx and contains nothing of this folder.
import App from '@/App'
import { api } from '@/api/axios'
import { detectLang } from '@/i18n/lang'
import { useI18n } from '@/i18n/I18nContext'
import { renderApp } from '@/renderApp'
import { demoAdapter } from './adapter'
import { createDemoApi } from './api'
import DemoBar from './DemoBar'
import { serveDownloads } from './downloads'
import { openStore, type DemoStore } from './store'

function DemoApp({ store }: { store: DemoStore }) {
  const { lang } = useI18n()
  const reset = async () => {
    await store.clear()
    localStorage.removeItem('token')
    window.location.assign(import.meta.env.BASE_URL)
  }
  return (
    <>
      <DemoBar onReset={reset} />
      {/* A new language is a new App: the made-up content has both, and the pages ask for it when they open */}
      <App key={lang} />
    </>
  )
}

openStore().then((store) => {
  const demo = createDemoApi(store, detectLang)
  api.defaults.baseURL = '/api'
  api.defaults.adapter = demoAdapter(demo)
  serveDownloads(demo)
  renderApp(<DemoApp store={store} />)
})
