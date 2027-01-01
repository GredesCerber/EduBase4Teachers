import { Link } from 'react-router-dom'
import { GRADES_KZ } from '@/constants/subjects'
import { useI18n } from '@/i18n/I18nContext'
import { catalogPath } from '@/utils/catalogPath'

/** Grades 1-11 as links to the catalogue. */
export default function GradePicker() {
  const { t } = useI18n()
  return (
    <nav aria-label={t('pages.home.byGrade')} className="min-w-0">
      <ul className="scroll-row items-center gap-1.5">
        {GRADES_KZ.map((g) => (
          <li key={g}>
            <Link to={catalogPath({ grade: g })} aria-label={t('common.grade', { n: g })} className="flex size-11 items-center justify-center rounded-full border-2 border-ink font-bold hover:bg-ink hover:text-sun">{g}</Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
