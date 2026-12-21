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
