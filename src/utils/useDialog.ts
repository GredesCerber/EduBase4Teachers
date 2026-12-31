import { useEffect, useRef } from 'react'

/**
 * Keyboard support for a dialog: Escape closes it, Tab stays inside, focus moves into it when it opens
 * and returns to the control that opened it when it closes.
 */
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !ref.current) return
      // Tab goes round inside the dialog instead of the page behind it
      const items = ref.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe')
      const first = items[0]
      const last = items[items.length - 1]
      // A control loses the focus when it is disabled, e.g. during a save
      const outside = !ref.current.contains(document.activeElement)
      if (!first || outside || (e.shiftKey ? document.activeElement === first || document.activeElement === ref.current : document.activeElement === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first)?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    ref.current?.focus()
    return () => {
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open])

  return ref
}
