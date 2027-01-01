import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import App from '@/App'
import { useI18n } from '@/i18n/I18nContext'
import DemoBar from './DemoBar'

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

/**
 * The site under the demo bar. The made-up content is in both languages, and the pages ask for it when they open:
 * after a change of the language the page opens anew, unless the visitor has something typed or chosen on it.
 */
export default function DemoSite({ onReset }: { onReset: () => void }) {
  const { lang } = useI18n()
  const { pathname } = useLocation()
  const [shownIn, setShownIn] = useState(lang)
  const touched = useRef(new Set<Field>())

  useEffect(() => {
    const draft = [...touched.current].some((field) => field.isConnected && (field.type === 'file' || field.value !== ''))
    if (draft) return
    touched.current.clear()
    setShownIn(lang)
  }, [lang, pathname])

  const onInput = (e: FormEvent) => {
    const field = e.target as Field
    // The text of a search is in the address
    if (field.type !== 'search') touched.current.add(field)
  }

  return (
    <>
      <DemoBar onReset={onReset} />
      <div className="contents" onInputCapture={onInput}>
        <App key={shownIn} />
      </div>
    </>
  )
}
