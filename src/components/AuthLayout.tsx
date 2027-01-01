import type { ReactNode } from 'react'
import Cover from '@/components/Cover'
import { usePageTitle } from '@/components/PageHead'
import { SUBJECTS_KZ } from '@/constants/subjects'
import { MATERIAL_TYPES_KZ } from '@/constants/materialTypes'

// Subject, type and grade of each book on the picture, as places in the lists of the catalogue
const BOOKS = [[6, 3, '7'], [3, 10, '6'], [5, 6, '8'], [8, 0, '5'], [0, 11, '9'], [20, 1, '4']] as const

/** Sign-in and sign-up: the form on the left, a shelf of books on the right of wide screens. */
export default function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <div className="flex-1 bg-sun">
      <div className="wrap grid items-center gap-12 pt-4 pb-10 md:pt-8 md:pb-14 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-20">
        <div className="mx-auto w-full max-w-[30rem] rounded-3xl bg-white p-5 sm:p-9">
          <h1 className="mb-6 text-4xl font-extrabold tracking-[-0.035em]">{title}</h1>
          {children}
        </div>
        <div aria-hidden="true" className="hidden lg:block">
          {[BOOKS.slice(0, 3), BOOKS.slice(3)].map((row, i) => (
            <div key={i} className={i ? 'mt-9' : undefined}>
              <div className="grid grid-cols-3 items-end gap-6 px-6">
                {row.map(([subject, type, grade]) => <Cover key={subject} subject={SUBJECTS_KZ[subject]} type={MATERIAL_TYPES_KZ[type]} grade={grade} />)}
              </div>
              <div className="h-4 rounded-sm bg-ink" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
