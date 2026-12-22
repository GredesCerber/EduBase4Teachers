// Its own file: the news feed caches the last good page for the whole process
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import axios from 'axios'
import { app, cleanupUploads } from './helpers.js'

after(cleanupUploads)

test('news feed survives a very deeply nested page', async (t) => {
  const depth = 20_000
  const nested = '<div>'.repeat(depth) + 'Глубокий текст' + '</div>'.repeat(depth)
  t.mock.method(axios, 'get', async () => ({
    data: `<html><body>
      <div class="tagpageCard"><a href="/ru/deep">${nested}</a><img src="/img/deep.jpg"></div>
      <div class="tagpageCard"><a href="/ru/plain">Обычная новость</a><img src="/img/plain.jpg"></div>
    </body></html>`,
  }))

  const res = await request(app).get('/api/news/inform')
  assert.equal(res.status, 200)
  assert.deepEqual(
    res.body.items.map((item) => item.title),
    ['Глубокий текст', 'Обычная новость']
  )
})
