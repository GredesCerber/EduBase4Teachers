import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SUBJECTS_KZ as SUBJECTS, GRADES_KZ as GRADES } from '@/constants/subjects'
import { MATERIAL_TYPES_KZ } from '@/constants/materialTypes'
import { getMaterials } from '@/api/axios'
import { subjectColors } from '@/components/Cover'
import MaterialDialog from '@/components/MaterialDialog'
import MaterialRow from '@/components/MaterialRow'
import PageHead from '@/components/PageHead'
import SearchBox from '@/components/SearchBox'
import { useI18n } from '@/i18n/I18nContext'
import type { UserMaterial } from '@/types/material'
import { toMaterial } from '@/utils/material'
import { useFavorites } from '@/utils/useFavorites'

const PAGE_SIZE = 20
const SORTS = ['new', 'popular', 'relevance'] as const
type Sort = (typeof SORTS)[number]

// Subjects shown before "All subjects" is opened
const SHORT_LIST = 11

const known = (value: string | null, list: readonly string[]) => (value && list.includes(value) ? value : '')

export default function Materials() {
  const { t, tp, errorText, subjectLabel, typeLabel } = useI18n()
  const starOf = useFavorites()
  // The filters live in the address: a link, a reload and "Back" keep them
  const [params, setParams] = useSearchParams()
  const subject = known(params.get('subject'), SUBJECTS)
  const grade = known(params.get('grade'), GRADES)
  const type = known(params.get('type'), MATERIAL_TYPES_KZ)
  const sort = (known(params.get('sort'), SORTS) || 'new') as Sort
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)
  const query = params.get('q') ?? ''

  // Text in the box; it goes to the address after a short pause
  const [q, setQ] = useState(query)
  const sentQuery = useRef(query)
  const [items, setItems] = useState<UserMaterial[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  // The raw error is kept so the message is translated at render time (and follows a language switch)
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [allSubjects, setAllSubjects] = useState(false)
  const list = useRef<HTMLDivElement | null>(null)

  /** Changes filters; any change but that of the page starts from the first page. */
  const change = useCallback((next: Record<string, string>) => {
    setParams((prev) => {
      const out = new URLSearchParams(prev)
      out.delete('page')
      for (const [key, value] of Object.entries(next)) {
        if (value) out.set(key, value)
        else out.delete(key)
      }
      return out
    }, { replace: true })
  }, [setParams])

  const sendQuery = useCallback((text: string) => {
    sentQuery.current = text
    change({ q: text })
  }, [change])

  // The address was changed by a link, not by typing here
  useEffect(() => {
    if (query === sentQuery.current) return
    sentQuery.current = query
    setQ(query)
  }, [query])

  // Debounce text search to reduce server load
  useEffect(() => {
    const text = q.trim()
    if (text === query.trim()) return
    const id = setTimeout(() => sendQuery(text), 300)
    return () => clearTimeout(id)
  }, [q, query, sendQuery])

  useEffect(() => {
    // Ignore responses of requests that were superseded by newer filters
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    const text = query.trim()
    getMaterials({ q: text, subject, grade, type, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, sort: text && sort !== 'popular' ? 'relevance' : sort })
      .then((res) => {
        if (cancelled) return
        setItems(res.materials.map(toMaterial))
        setHasMore(res.materials.length === PAGE_SIZE)
      })
      .catch((e) => {
        if (cancelled) return
        setItems([])
        setHasMore(false)
        setLoadError({ error: e })
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query, subject, grade, type, sort, page])

  const goTo = (next: number) => {
    change({ page: next > 1 ? String(next) : '' })
    list.current?.scrollIntoView({ block: 'start' })
  }

  const filtered = Boolean(q || subject || type || grade)
  const chosen = [subject, grade, type].filter(Boolean).length
  const opened = items.find((m) => m.id === openId)

  const option = (name: string, value: string, current: string, text: string) => (
    <li key={value}>
      <button
        type="button"
        aria-pressed={value === current}
        onClick={() => change({ [name]: value === current ? '' : value })}
        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left leading-tight lg:min-h-9 ${value === current ? 'bg-ink font-semibold text-white' : 'hover:bg-sun'}`}
      >
        {name === 'subject' && value && <span aria-hidden="true" style={subjectColors(value)} className="h-5 w-3.5 shrink-0 rounded-[2px_4px_4px_2px] bg-(--cover) shadow-[inset_3px_0_0_rgb(0_0_0/0.18),inset_0_0_0_1px_rgb(23_21_15/0.12)]" />}
        {text}
      </button>
    </li>
  )

  const filters = (
    <div className="space-y-7">
      <div role="group" aria-labelledby="filter-grade">
        <h2 id="filter-grade" className="mb-2.5 text-lg">{t('materials.grade')}</h2>
        <div className="grid grid-cols-6 gap-1.5">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={g === grade}
              aria-label={t('common.grade', { n: g })}
              onClick={() => change({ grade: g === grade ? '' : g })}
              className={`min-h-11 rounded-lg border-2 border-ink font-bold lg:min-h-10 ${g === grade ? 'bg-ink text-white' : 'hover:bg-sun'}`}
            >
              {g}
            </button>
          ))}
          <button type="button" aria-pressed={!grade} aria-label={t('materials.allGrades')} onClick={() => change({ grade: '' })} className={`min-h-11 rounded-lg border-2 border-ink text-sm font-bold lg:min-h-10 ${grade ? 'hover:bg-sun' : 'bg-ink text-white'}`}>{t('materials.all')}</button>
        </div>
      </div>
      <div role="group" aria-labelledby="filter-subject">
        <h2 id="filter-subject" className="mb-1.5 text-lg">{t('materials.subject')}</h2>
        <ul className="-mx-3">
          {option('subject', '', subject, t('materials.allSubjects'))}
          {SUBJECTS.slice(0, allSubjects || SUBJECTS.indexOf(subject) >= SHORT_LIST ? undefined : SHORT_LIST).map((s) => option('subject', s, subject, subjectLabel(s)))}
        </ul>
        <button type="button" className="link mt-1 py-2 text-sm font-semibold" aria-expanded={allSubjects} onClick={() => setAllSubjects((v) => !v)}>{t(allSubjects ? 'materials.fewerSubjects' : 'materials.moreSubjects')}</button>
      </div>
      <div role="group" aria-labelledby="filter-type">
        <h2 id="filter-type" className="mb-1.5 text-lg">{t('materials.type')}</h2>
        <ul className="-mx-3">
          {option('type', '', type, t('materials.allTypes'))}
          {MATERIAL_TYPES_KZ.map((v) => option('type', v, type, typeLabel(v)))}
        </ul>
      </div>
    </div>
  )

  return (
    <>
      <PageHead
        title={t('nav.materials')}
        // Wide screens have the same button in the header
        actions={<Link to="/account/my" className="btn btn-outline bg-transparent hover:bg-white xl:hidden">{t('account.add.title')}</Link>}
      >
        <div className="max-w-4xl">
          <SearchBox label={t('materials.searchByTitle')} placeholder={t('materials.searchPlaceholder')} value={q} onChange={setQ} onSubmit={() => sendQuery(q.trim())} />
        </div>
      </PageHead>

      <div className="wrap grid items-start gap-x-12 gap-y-5 py-6 md:py-9 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        <aside aria-label={t('materials.filters')}>
          {/* On a phone the filters fold, so that the list is seen at once */}
          <button type="button" className="btn btn-outline w-full lg:hidden" aria-expanded={filtersOpen} aria-controls="filters" onClick={() => setFiltersOpen((v) => !v)}>
            {t('materials.filters')}{chosen > 0 && `: ${chosen}`}
          </button>
          <div id="filters" className={`${filtersOpen ? 'mt-5' : 'hidden'} lg:mt-0 lg:block`}>
            {filters}
            <button type="button" className="btn btn-primary mt-6 w-full lg:hidden" onClick={() => { setFiltersOpen(false); list.current?.scrollIntoView({ block: 'start' }) }}>{t('materials.showList')}</button>
          </div>
        </aside>

        <div ref={list} className="min-w-0 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-b-2 border-ink pb-4">
            <p role="status" className="text-lg font-semibold">
              {loading ? t('common.loading')
                : loadError ? ''
                : page === 1 && !hasMore ? tp('materials.found', items.length)
                : t('materials.page', { n: page })}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {(filtered || sort !== 'new') && (
                <button type="button" className="link py-2 font-semibold" onClick={() => { setQ(''); sentQuery.current = ''; setParams({}, { replace: true }) }}>{t('materials.resetFilters')}</button>
              )}
              <label className="flex items-center gap-3">
                <span className="text-sm font-semibold max-sm:sr-only">{t('materials.sort')}</span>
                <select className="field w-auto" value={sort} onChange={(e) => change({ sort: e.target.value === 'new' ? '' : e.target.value })}>
                  <option value="new">{t('materials.sortNew')}</option>
                  <option value="popular">{t('materials.sortPopular')}</option>
                  <option value="relevance">{t('materials.sortRelevance')}</option>
                </select>
              </label>
            </div>
          </div>

          <h2 className="sr-only">{t('materials.list')}</h2>
          {loadError && <p role="alert" className="mt-6 text-danger">{errorText(loadError.error, 'materials.loadError')}</p>}
          {!loadError && !loading && items.length === 0 && (
            <div className="panel mt-6 max-w-2xl text-lg">{t(filtered ? 'materials.notFound' : 'materials.empty')}</div>
          )}
          <ul className="divide-y-2 divide-line">
            {items.map((m) => (
              <li key={m.id}><MaterialRow material={m} onOpen={() => setOpenId(m.id)} star={starOf(m)} /></li>
            ))}
          </ul>

          {(page > 1 || hasMore) && (
            <nav aria-label={t('materials.pages')} className="mt-10 flex items-center justify-center gap-4">
              <button type="button" className="btn btn-outline" onClick={() => goTo(page - 1)} disabled={page <= 1}>{t('common.prev')}</button>
              <span className="min-w-8 text-center text-lg font-bold">{page}</span>
              <button type="button" className="btn btn-outline" onClick={() => goTo(page + 1)} disabled={!hasMore}>{t('common.next')}</button>
            </nav>
          )}
        </div>
      </div>

      {opened && (
        <MaterialDialog
          material={opened}
          onClose={() => setOpenId(null)}
          onViewed={(id) => setItems((prev) => prev.map((m) => (m.id === id ? { ...m, views: (m.views ?? 0) + 1 } : m)))}
        />
      )}
    </>
  )
}
