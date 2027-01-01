import { useEffect, useState } from 'react'
import PageHead from '@/components/PageHead'
import { getInformNews, serverUrl } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'

type NewsItem = { title: string; url: string; image?: string | null; summary?: string | null; publishedAt?: string | null }

/** The site a piece of news comes from; empty for a page of this site. */
function sourceOf(url: string) {
  try {
    const { host } = new URL(url, window.location.href)
    return host === window.location.host ? '' : host.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default function News() {
  const { t } = useI18n()
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let ignore = false
    ;(async () => {
      try {
        setLoading(true)
        const res = await getInformNews()
        const filtered = (res.items || []).filter((it) => {
          const t = (it.title || '').toLowerCase()
          const u = (it.url || '').toLowerCase()
          const im = (it.image || '').toLowerCase()
          // Russian ad markers are written as unicode escapes (news items come from a Russian-language source)
          const adWords = ['\u0440\u0435\u043a\u043b\u0430\u043c\u0430', '\u043d\u0430 \u043f\u0440\u0430\u0432\u0430\u0445 \u0440\u0435\u043a\u043b\u0430\u043c\u044b', 'promo', '\u043f\u0440\u043e\u043c\u043e', 'sponsor', 'sponsored', 'adv', 'banner', 'adfox']
          return !adWords.some((w) => t.includes(w) || u.includes(w) || im.includes(w))
        })
        if (!ignore) {
          setItems(filtered)
          setUnavailable(Boolean(res.unavailable) && filtered.length === 0)
        }
      } catch {
        if (!ignore) setError('load')
      } finally {
        if (!ignore) setLoading(false)
      }
    })()
    return () => { ignore = true }
  }, [])

  return (
    <>
      <PageHead title={t('nav.news')} text={t('pages.news.sectionDescription')} />
      <div className="wrap py-8 md:py-10">
        {loading && <p role="status" className="text-soft">{t('common.loading')}</p>}
        {error && <p role="alert" className="text-danger">{t('pages.news.loadFailed')}</p>}
        {!loading && !error && items.length === 0 && (
          <div className="panel max-w-2xl">
            <p className="text-lg">{unavailable ? t('pages.news.unavailable') : t('pages.news.empty')}</p>
            <a href="https://www.inform.kz" target="_blank" rel="noreferrer" className="btn btn-primary mt-5">{t('pages.news.openSource')}</a>
          </div>
        )}
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((n, i) => (
            <li key={i} className="relative">
              {n.image && (
                <div className="mb-4 h-48 overflow-hidden rounded-2xl bg-sand">
                  <img
                    src={serverUrl(n.image)}
                    alt=""
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      // Hide broken image; keep placeholder background
                      (e.currentTarget as HTMLImageElement).style.display = 'none'
                    }}
                  />
                </div>
              )}
              <h2 className="text-xl leading-snug">
                <a href={n.url} target="_blank" rel="noreferrer" className="decoration-2 underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline">{n.title}</a>
              </h2>
              {n.summary && <p className="mt-2 line-clamp-4">{n.summary}</p>}
              <p className="mt-2 text-sm text-soft">{[sourceOf(n.url), n.publishedAt].filter(Boolean).join(', ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
