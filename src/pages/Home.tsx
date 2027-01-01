import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getMaterials, listForumThreads, type ForumThread } from '@/api/axios'
import Avatar from '@/components/Avatar'
import Cover from '@/components/Cover'
import GradePicker from '@/components/GradePicker'
import MaterialCard from '@/components/MaterialCard'
import MaterialDialog from '@/components/MaterialDialog'
import { usePageTitle } from '@/components/PageHead'
import SearchBox from '@/components/SearchBox'
import { useI18n } from '@/i18n/I18nContext'
import type { UserMaterial } from '@/types/material'
import { catalogPath } from '@/utils/catalogPath'
import { toMaterial } from '@/utils/material'
import { useFavorites } from '@/utils/useFavorites'

const SHELF = 6
const FRESH = 5

export default function Home() {
  const { t, tp, errorText, formatDate } = useI18n()
  const navigate = useNavigate()
  const starOf = useFavorites()
  const [q, setQ] = useState('')
  // The most opened materials stand on the shelf; a new one can be in both lists
  const [shelf, setShelf] = useState<UserMaterial[]>([])
  const [fresh, setFresh] = useState<UserMaterial[] | null>(null)
  const [error, setError] = useState<{ error: unknown } | null>(null)
  const [threads, setThreads] = useState<ForumThread[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  usePageTitle()

  useEffect(() => {
    let ignore = false
    Promise.all([
      getMaterials({ sort: 'popular', limit: SHELF }),
      getMaterials({ sort: 'new', limit: FRESH }),
    ])
      .then(([popular, latest]) => {
        if (ignore) return
        setShelf(popular.materials.map(toMaterial))
        setFresh(latest.materials.map(toMaterial))
      })
      .catch((e) => { if (!ignore) setError({ error: e }) })
    // The forum is an extra here: without it the page is complete
    listForumThreads({ sort: 'active', limit: 3 })
      .then((res) => { if (!ignore) setThreads(res.threads || []) })
      .catch(() => {})
    return () => { ignore = true }
  }, [])

  const opened = [...shelf, ...(fresh ?? [])].find((m) => m.id === openId)
  const countView = (id: string) => {
    const add = (list: UserMaterial[]) => list.map((m) => (m.id === id ? { ...m, views: (m.views ?? 0) + 1 } : m))
    setShelf(add)
    setFresh((prev) => prev && add(prev))
  }

  return (
    <>
      <section className="relative overflow-hidden bg-sun pt-4 md:pt-9">
        <div className="wrap">
          <h1 className="text-[2.45rem] leading-[1.03] font-extrabold tracking-[-0.045em] sm:text-6xl lg:text-7xl xl:text-[5.25rem]">{t('pages.home.title')}</h1>
          <div className="mt-5 grid items-center gap-x-7 gap-y-4 md:mt-8 xl:grid-cols-[minmax(0,1fr)_auto]">
            <SearchBox label={t('materials.searchByTitle')} placeholder={t('materials.searchPlaceholder')} value={q} onChange={setQ} onSubmit={() => navigate(catalogPath({ q: q.trim() }))} />
            <GradePicker />
          </div>
        </div>
        {/* The shelf the books stand on */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-16 bg-ink" />
        <div className="wrap relative mt-7 pb-6 md:mt-10">
          <h2 className="sr-only">{t('pages.home.shelf')}</h2>
          <ul className="-mx-[18px] flex min-h-44 snap-x items-end scroll-px-[18px] gap-3.5 overflow-x-auto px-[18px] pt-3 [scrollbar-width:none] md:mx-0 md:grid md:min-h-56 md:grid-cols-6 md:gap-5 md:overflow-visible md:px-0">
            {shelf.map((m) => (
              <li key={m.id} className="w-[41vw] max-w-52 shrink-0 snap-start md:w-auto">
                <button type="button" className="lift block w-full rounded-lg text-left" aria-label={m.title} title={m.title} onClick={() => setOpenId(m.id)}>
                  <Cover subject={m.subject} type={m.type} grade={m.grade} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="wrap space-y-14 py-10 md:space-y-16 md:py-14">
        <section>
          <SectionTitle title={t('pages.home.fresh')} to="/materials" link={t('pages.home.toMaterials')} />
          {error && <p role="alert" className="text-danger">{errorText(error.error, 'materials.loadError')}</p>}
          {!error && !fresh && <p className="text-soft">{t('common.loading')}</p>}
          {fresh?.length === 0 && (
            <div className="panel">
              <p>{t('materials.empty')}</p>
              <Link to="/account/my" className="btn btn-primary mt-4">{t('account.add.title')}</Link>
            </div>
          )}
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-6">
            {/* One row on every screen, two rows of two on a phone */}
            {fresh?.map((m, i) => (
              <li key={m.id} className={i === 3 ? 'sm:hidden lg:block' : i > 3 ? 'hidden lg:block' : undefined}><MaterialCard material={m} onOpen={() => setOpenId(m.id)} star={starOf(m)} /></li>
            ))}
          </ul>
        </section>

        {threads.length > 0 && (
          <section>
            <SectionTitle title={t('pages.home.forum')} to="/experience/forum" link={t('pages.home.toForum')} />
            <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
              {threads.map((th) => (
                <li key={th.id} className="panel relative flex flex-col hover:bg-sun">
                  <h3 className="mb-6 break-words text-xl leading-tight">
                    <Link to={`/experience/forum/${th.id}`} className="after:absolute after:inset-0 after:content-['']">{th.title}</Link>
                  </h3>
                  <p className="mt-auto flex items-center gap-3 text-sm">
                    <Avatar name={th.author_name} />
                    <span className="min-w-0 break-words"><b className="font-semibold">{th.author_name}</b><br />{tp('forum.postsCount', th.posts_count)}, {formatDate(th.last_post_at || th.created_at)}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {opened && (
        <MaterialDialog
          material={opened}
          onClose={() => setOpenId(null)}
          onViewed={countView}
        />
      )}
    </>
  )
}

function SectionTitle({ title, to, link }: { title: string; to: string; link: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.035em] md:text-4xl">{title}</h2>
      <Link to={to} className="link py-1 font-semibold">{link}</Link>
    </div>
  )
}
