// Error responses carry a stable `code` that the client translates into the UI language.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, registerUser, createMaterial, cleanupUploads } from './helpers.js'

after(cleanupUploads)

test('wrong credentials answer with code invalid_credentials', async () => {
  const user = await registerUser()
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: user.user.email, password: 'wrong-password' })
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'invalid_credentials')
  assert.equal(typeof res.body.message, 'string')
})

test('missing token answers with code unauthorized', async () => {
  const res = await request(app).get('/api/auth/me')
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'unauthorized')
})

test('duplicate email answers with code email_in_use', async () => {
  const user = await registerUser()
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: user.user.email, name: 'Dup', password: 'secret123' })
  assert.equal(res.status, 409)
  assert.equal(res.body.code, 'email_in_use')
})

test('a rejected upload answers with code unsupported_file_type', async () => {
  const user = await registerUser()
  const res = await createMaterial(user, {}, { name: 'evil.exe', type: 'application/x-msdownload', content: 'MZ' })
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'unsupported_file_type')
})

test('forum thread with a short title answers with code title_too_short', async () => {
  const user = await registerUser()
  const res = await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'ab' })
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'title_too_short')
})

test('no error response is left without a code', async () => {
  const res = await request(app).get('/api/materials/abc/download')
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'invalid_id')
})

test('unknown subject, type or grade is rejected with its own code', async () => {
  const user = await registerUser()
  assert.equal((await createMaterial(user, { subject: 'Mathematics' })).body.code, 'invalid_subject')
  assert.equal((await createMaterial(user, { type: 'Notes' })).body.code, 'invalid_type')
  assert.equal((await createMaterial(user, { grade: '12' })).body.code, 'invalid_grade')
  assert.equal((await createMaterial(user)).status, 201)
})

test('a material rejected for an unknown subject leaves no file in uploads', async () => {
  const fs = await import('node:fs')
  const { uploadsDir } = await import('./helpers.js')
  const before = fs.readdirSync(uploadsDir).length
  const user = await registerUser()
  const res = await createMaterial(user, { subject: 'Mathematics' })
  assert.equal(res.body.code, 'invalid_subject')
  assert.equal(fs.readdirSync(uploadsDir).length, before)
})

test('a request the server cannot read answers with 400 or 413, not with a server error', async () => {
  const user = await registerUser()
  const material = (await createMaterial(user)).body.material
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'No body' })).body.thread
  const login = () => request(app).post('/api/auth/login')
  const cases = [
    [login().type('json').send('{"a":'), 400, 'bad_request'],
    [login().send({ email: 'x'.repeat(200_000) }), 413, 'bad_request'],
    [request(app).get('/api/materials/%E0%A4%A/download'), 400, 'bad_request'],
    // No body at all
    [login(), 400, 'missing_fields'],
    [request(app).post('/api/auth/register'), 400, 'missing_fields'],
    [request(app).post('/api/materials').set('Authorization', user.auth), 400, 'missing_fields'],
    [request(app).post('/api/forum/threads').set('Authorization', user.auth), 400, 'title_too_short'],
    [request(app).post(`/api/forum/threads/${thread.id}/posts`).set('Authorization', user.auth), 400, 'empty_message'],
  ]
  for (const [req, status, code] of cases) {
    const res = await req
    assert.deepEqual([res.status, res.body.code], [status, code])
  }
  const put = await request(app).put(`/api/materials/${material.id}`).set('Authorization', user.auth)
  assert.notEqual(put.status, 500)
})

test('a fractional limit or offset is rounded down', async () => {
  const user = await registerUser()
  for (const title of ['Fraction A', 'Fraction B']) {
    await createMaterial(user, { title })
    await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title })
  }
  const materials = await request(app).get('/api/materials?q=Fraction&limit=1.5&offset=0.5')
  assert.equal(materials.status, 200)
  assert.equal(materials.body.materials.length, 1)
  const threads = await request(app).get('/api/forum/threads?q=fraction&limit=1.5&offset=0.5')
  assert.equal(threads.status, 200)
  assert.equal(threads.body.threads.length, 1)
})

test('a field that holds an object or a list instead of text answers with bad_request', async () => {
  const user = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'Nested' })).body.thread
  const post = (url) => request(app).post(url).set('Authorization', user.auth)
  const answers = [
    await request(app).post('/api/auth/login').send({ email: { toString: 1 }, password: 'x' }),
    await post('/api/forum/threads').send({ title: { a: 1 } }),
    await post('/api/forum/threads').send({ title: ['one', 'two'] }),
    await post(`/api/forum/threads/${thread.id}/posts`).field('content[a]', 'x'),
    await createMaterial(user, { 'title[a]': 'x' }),
  ]
  for (const res of answers) assert.deepEqual([res.status, res.body.code], [400, 'bad_request'])
})
