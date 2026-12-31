import { useEffect, useState } from 'react'
import Section from '@/components/Section'
import { getInformNews, serverUrl } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'

type NewsItem = { title: string; url: string; image?: string | null; summary?: string | null; publishedAt?: string | null }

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
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-bold">{t('nav.news')}</h1>
      <Section title={t('pages.news.sectionTitle')} description={t('pages.news.sectionDescription')}>
        {loading && <div className="text-slate-600">{t('common.loading')}</div>}
        {error && <div className="text-red-600">{t('pages.news.loadFailed')}</div>}
        {!loading && !error && (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((n, i) => (
              <li key={i} className="border rounded-md overflow-hidden bg-white">
                <a href={n.url} target="_blank" rel="noreferrer" className="block w-full h-40 bg-slate-100">
                  {n.image ? (
                    <img
                      src={serverUrl(n.image)}
                      alt=""
                      className="w-full h-40 object-cover"
                      onError={(e) => {
                        // Hide broken image; keep placeholder background
                        (e.currentTarget as HTMLImageElement).style.display = 'none'
                      }}
                    />
                  ) : null}
                </a>
                <div className="p-3 space-y-2">
                  <a href={n.url} target="_blank" rel="noreferrer" className="font-medium hover:underline line-clamp-3 block">
                    {n.title}
                  </a>
                  {n.publishedAt && <div className="text-xs text-slate-500">{n.publishedAt}</div>}
                  {n.summary && <div className="text-sm text-slate-700 line-clamp-3">{n.summary}</div>}
                  <div className="pt-1">
                    <a href={n.url} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">{t('pages.news.openSource')}</a>
                  </div>
                </div>
              </li>
            ))}
            {items.length === 0 && !loading && !error && (
              <li className="text-slate-600">
                {unavailable ? t('pages.news.unavailable') : t('pages.news.empty')}
              </li>
            )}
          </ul>
        )}
      </Section>
    </div>
  )
}
