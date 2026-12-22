import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import axios from 'axios'
import { app, cleanupUploads } from './helpers.js'

after(cleanupUploads)

const LIST_PAGE = `<!doctype html><html><body>
  <div class="tagpageCard">
    <a href="/ru/first-news"><picture><source srcset="/img/a-320.webp 320w, /img/a-640.webp 640w"></picture></a>
    <div class="tagpageCard_title"> Первая новость &amp; школа </div>
    <div class="tagpageCard_desc">Краткое описание</div>
    <div class="tagpageCard_time">12:30</div>
  </div>
  <div class="catpageCard">
    <a href="//www.inform.kz/ru/second-news" title="Вторая новость"></a>
    <p><time>вчера</time></p><p>Текст второй новости</p>
  </div>
  <div class="tagpageCard"><a href="/ru/promo">Реклама: купите курс</a></div>
  <div class="tagpageCard"><a>Без ссылки</a></div>
  <article style="background-image: url('/img/bg.jpg')">
    <a href="https://www.inform.kz/ru/third-news"></a><h2>Третья <b>новость</b></h2>
    <p>Первый абзац</p><p>Второй</p><time datetime="2026-12-20">20 декабря</time>
  </article>
  <div class="news__item" href="/ru/own-link">
    <a title="Четвёртая">x</a><noscript><img src="/img/noscript.jpg"></noscript>
    <div class="news__desc">Описание<script>1</script></div><time>10:00</time><time>11:00</time>
  </div>
  <div class="list-news__item"><template><a href="/ru/hidden">Шаблон</a></template><a href="/ru/fifth">Пятая</a><img src="data:image/png;base64,AA" data-src="//static.inform.kz/e.jpg"></div>
  <div class="tagpageCard adfox"><a href="/ru/ad">Обычный текст</a></div>
</body></html>`

const ARTICLE_PAGE = `<html><head><meta property="og:image" content="/img/b.jpg"></head><body></body></html>`

const proxied = (url) => `/api/news/image?u=${encodeURIComponent(url)}`

test('news feed parses the list page and fills missing images from the articles', async (t) => {
  t.mock.method(axios, 'get', async (url) => ({
    data: url === 'https://www.inform.kz/ru/second-news' ? ARTICLE_PAGE : LIST_PAGE,
  }))

  const res = await request(app).get('/api/news/inform')
  assert.equal(res.status, 200)
  assert.equal(res.body.cached, false)
  assert.deepEqual(res.body.items, [
    {
      title: 'Первая новость & школа',
      url: 'https://www.inform.kz/ru/first-news',
      image: proxied('https://www.inform.kz/img/a-640.webp'),
      summary: 'Краткое описание',
      publishedAt: '12:30',
    },
    {
      title: 'Вторая новость',
      url: 'https://www.inform.kz/ru/second-news',
      image: null,
      // Known quirk: without a description block the first <p> wins, even if it only holds the date
      summary: 'вчера',
      publishedAt: 'вчера',
    },
    {
      title: 'Третья новость',
      url: 'https://www.inform.kz/ru/third-news',
      image: proxied('https://www.inform.kz/img/bg.jpg'),
      summary: 'Первый абзац',
      publishedAt: '2026-12-20',
    },
    {
      title: 'Четвёртая',
      url: 'https://www.inform.kz/ru/own-link',
      image: null,
      summary: 'Описание1',
      publishedAt: '10:0011:00',
    },
    {
      title: 'Пятая',
      url: 'https://www.inform.kz/ru/fifth',
      image: proxied('https://static.inform.kz/e.jpg'),
      summary: null,
      publishedAt: null,
    },
  ])

  // The article image arrives in the background, after the first answer
  let image = null
  for (let i = 0; i < 100 && !image; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20))
    image = (await request(app).get('/api/news/inform')).body.items[1].image
  }
  assert.equal(image, proxied('https://www.inform.kz/img/b.jpg'))
})
