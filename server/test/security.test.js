import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import jwt from 'jsonwebtoken'
import axios from 'axios'
import request from 'supertest'
import { app, db, registerUser, createMaterial, cleanupUploads, TEST_JWT_SECRET } from './helpers.js'

after(cleanupUploads)

test('CORS: listed origin gets headers, unlisted origin does not, no Origin still works', async () => {
  const ok = await request(app).get('/api/health').set('Origin', 'https://app.example.com')
  assert.equal(ok.status, 200)
  assert.equal(ok.headers['access-control-allow-origin'], 'https://app.example.com')
  assert.equal(ok.headers['access-control-allow-credentials'], 'true')

  const denied = await request(app).get('/api/health').set('Origin', 'https://evil.example')
  assert.equal(denied.headers['access-control-allow-origin'], undefined)

  const none = await request(app).get('/api/health')
  assert.equal(none.status, 200)
})

test('/uploads: nosniff everywhere, inline only for images and PDF', async () => {
  const u = await registerUser()
  const pdf = (
    await createMaterial(u, {}, { name: 'a.pdf', type: 'application/pdf', content: '%PDF-1.4' })
  ).body.material
  const png = (await createMaterial(u, {}, { name: 'a.png', type: 'image/png', content: 'PNG' }))
    .body.material
  const docx = (
    await createMaterial(
      u,
      {},
      {
        name: 'a.docx',
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        content: 'DOCX',
      }
    )
  ).body.material

  const get = (m) => request(app).get('/uploads/' + path.basename(m.file_url))
  for (const m of [pdf, png]) {
    const res = await get(m)
    assert.equal(res.status, 200)
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(res.headers['content-disposition'], undefined)
  }
  const dl = await get(docx)
  assert.equal(dl.status, 200)
  assert.equal(dl.headers['x-content-type-options'], 'nosniff')
  assert.equal(dl.headers['content-disposition'], 'attachment; filename="a.docx"')

  // Forum uploads can be text/plain: forced to download as well
  const th = (
    await request(app)
      .post('/api/forum/threads')
      .set('Authorization', u.auth)
      .send({ title: 'Uploads thread' })
  ).body.thread
  await request(app)
    .post(`/api/forum/threads/${th.id}/posts`)
    .set('Authorization', u.auth)
    .field('content', 'file')
    .attach('files', Buffer.from('hi'), { filename: 'n.txt', contentType: 'text/plain' })
  const files = (await request(app).get(`/api/forum/threads/${th.id}`)).body.posts[0].files
  const txt = await request(app).get('/uploads/' + path.basename(files[0].file_url))
  assert.equal(txt.headers['content-disposition'], 'attachment; filename="n.txt"')
})

test('forum: posting, liking and reacting on a missing target is 404, not 500', async () => {
  const u = await registerUser()
  const post = await request(app)
    .post('/api/forum/threads/999999/posts')
    .set('Authorization', u.auth)
    .send({ content: 'hello' })
  assert.equal(post.status, 404)
  const withFile = await request(app)
    .post('/api/forum/threads/999999/posts')
    .set('Authorization', u.auth)
    .field('content', 'hello')
    .attach('files', Buffer.from('x'), { filename: 'n.txt', contentType: 'text/plain' })
  assert.equal(withFile.status, 404)
  assert.equal(
    (await request(app).post('/api/forum/threads/999999/like').set('Authorization', u.auth)).status,
    404
  )
  assert.equal(
    (
      await request(app)
        .post('/api/forum/posts/999999/react')
        .set('Authorization', u.auth)
        .send({ type: 'like' })
    ).status,
    404
  )
})

test('ids must be positive integers', async () => {
  const u = await registerUser()
  for (const bad of ['0', '-1', '1.5', 'abc', '1e1x']) {
    assert.equal((await request(app).get(`/api/forum/threads/${bad}`)).status, 400, `thread ${bad}`)
    assert.equal(
      (
        await request(app)
          .post(`/api/forum/threads/${bad}/posts`)
          .set('Authorization', u.auth)
          .send({ content: 'x' })
      ).status,
      400,
      `post ${bad}`
    )
    assert.equal(
      (await request(app).post(`/api/materials/${bad}/favorite`).set('Authorization', u.auth))
        .status,
      400,
      `favorite ${bad}`
    )
    assert.equal(
      (await request(app).get(`/api/materials/${bad}/download`)).status,
      400,
      `download ${bad}`
    )
    assert.equal((await request(app).get(`/api/files/${bad}/download`)).status, 400, `file ${bad}`)
  }
})

test('register enforces the same minimum password length as change-password', async () => {
  const short = await request(app)
    .post('/api/auth/register')
    .send({ email: 'short@example.com', name: 'Short', password: '12345' })
  assert.equal(short.status, 400)
  assert.equal(short.body.code, 'password_too_short')
  assert.equal(short.body.min, 6)
  const ok = await request(app)
    .post('/api/auth/register')
    .send({ email: 'six@example.com', name: 'Six', password: '123456' })
  assert.equal(ok.status, 201)
})

test('admin rights are read from the database, not from the token claim', async () => {
  const owner = await registerUser()
  const other = await registerUser()
  const m = (await createMaterial(owner)).body.material

  // A token that claims admin for a user who is not one in the database
  const forged = jwt.sign(
    { sub: other.user.id, email: other.user.email, name: other.user.name, is_admin: true },
    TEST_JWT_SECRET
  )
  const denied = await request(app)
    .delete(`/api/materials/${m.id}`)
    .set('Authorization', `Bearer ${forged}`)
  assert.equal(denied.status, 403)

  // A token issued before the user was promoted still works once the database says admin
  await new Promise((resolve, reject) =>
    db.run('UPDATE users SET is_admin = 1 WHERE id = ?', [other.user.id], (e) =>
      e ? reject(e) : resolve()
    )
  )
  const allowed = await request(app)
    .put(`/api/materials/${m.id}`)
    .set('Authorization', other.auth)
    .field('title', 'Promoted edit')
  assert.equal(allowed.status, 200)

  // ...and demotion takes effect immediately, even though the token still says admin
  await new Promise((resolve, reject) =>
    db.run('UPDATE users SET is_admin = 0 WHERE id = ?', [other.user.id], (e) =>
      e ? reject(e) : resolve()
    )
  )
  const demoted = await request(app)
    .put(`/api/materials/${m.id}`)
    .set('Authorization', `Bearer ${forged}`)
    .field('title', 'Should fail')
  assert.equal(demoted.status, 403)
})

test('news image proxy only passes through images', async (t) => {
  const url = '/api/news/image?u=' + encodeURIComponent('https://www.inform.kz/photo.jpg')
  const respond = (headers, data) => t.mock.method(axios, 'get', async () => ({ headers, data }))

  const html = respond(
    { 'content-type': 'text/html; charset=utf-8' },
    Buffer.from('<script>alert(1)</script>')
  )
  const blocked = await request(app).get(url)
  assert.equal(blocked.status, 204)
  assert.equal(blocked.text, '')
  html.mock.restore()

  const none = respond({}, Buffer.from('data'))
  assert.equal((await request(app).get(url)).status, 204)
  none.mock.restore()

  const img = respond({ 'content-type': 'image/png' }, Buffer.from('PNGDATA'))
  const ok = await request(app).get(url)
  assert.equal(ok.status, 200)
  assert.equal(ok.headers['content-type'], 'image/png')
  assert.equal(ok.headers['x-content-type-options'], 'nosniff')
  assert.equal(ok.body.toString(), 'PNGDATA')
  img.mock.restore()
})

test('news feed reports the source as unavailable when every source fails', async (t) => {
  const err = Object.assign(new Error('Request failed with status code 403'), { response: { status: 403 } })
  const get = t.mock.method(axios, 'get', async () => {
    throw err
  })
  const res = await request(app).get('/api/news/inform')
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.items, [])
  assert.equal(res.body.unavailable, true)
  get.mock.restore()
})
