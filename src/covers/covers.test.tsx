import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import catalog from '../../shared/catalog.json'
import Cover from '@/components/Cover'
import { ART } from '@/covers/art'
import { I18nProvider } from '@/i18n/I18nContext'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('covers', () => {
  it('has an own drawing for every subject of the catalogue', () => {
    const arts = catalog.subjects.map((s) => s.art)
    expect(arts.filter((art) => !ART[art])).toEqual([])
    expect(new Set(arts).size).toBe(catalog.subjects.length)
  })

  it.each(Object.entries(ART))('%s: text on the cover is readable', (_, { colors: [bg, ink] }) => {
    expect(contrast(bg, ink)).toBeGreaterThanOrEqual(4.5)
  })

  it('draws a material with an unknown subject and hides the picture from screen readers', () => {
    const { container } = render(<I18nProvider initialLang="en"><Cover subject="Robotics" type="Quiz" grade="5" /></I18nProvider>)
    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(container).toHaveTextContent('RoboticsQuiz5')
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})
