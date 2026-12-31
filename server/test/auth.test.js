import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, registerUser, getAdmin, cleanupUploads } from './helpers.js'

after(cleanupUploads)

test('GET /api/health answers ok', async () => {
  const res = await request(app).get('/api/health')
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { ok: true })
})

test('register creates a user and returns a token', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'Teacher@Example.com', name: 'Teacher', password: 'secret123' })
  assert.equal(res.status, 201)
  assert.ok(res.body.token)
  assert.equal(res.body.user.email, 'teacher@example.com')
  assert.equal(res.body.user.is_admin, false)
  assert.equal(res.body.user.password_hash, undefined)
})

test('register rejects missing fields and duplicate emails', async () => {
  const missing = await request(app).post('/api/auth/register').send({ email: 'x@example.com' })
  assert.equal(missing.status, 400)
  await registerUser({ email: 'dup@example.com' })
  const dup = await request(app)
    .post('/api/auth/register')
    .send({ email: 'DUP@example.com', name: 'Dup', password: 'secret123' })
  assert.equal(dup.status, 409)
})

test('login succeeds with the right password and fails with a wrong one', async () => {
  const u = await registerUser({ email: 'login@example.com', password: 'secret123' })
  const ok = await request(app)
    .post('/api/auth/login')
    .send({ email: 'LOGIN@example.com', password: 'secret123' })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.id, u.user.id)
  assert.ok(ok.body.token)

  const bad = await request(app)
    .post('/api/auth/login')
    .send({ email: 'login@example.com', password: 'nope' })
  assert.equal(bad.status, 401)
  const unknown = await request(app)
    .post('/api/auth/login')
    .send({ email: 'nobody@example.com', password: 'secret123' })
  assert.equal(unknown.status, 401)
  const missing = await request(app).post('/api/auth/login').send({ email: 'login@example.com' })
  assert.equal(missing.status, 400)
})

test('GET /api/auth/me needs a valid token', async () => {
  const u = await registerUser()
  const me = await request(app).get('/api/auth/me').set('Authorization', u.auth)
  assert.equal(me.status, 200)
  assert.equal(me.body.user.email, u.user.email)

  assert.equal((await request(app).get('/api/auth/me')).status, 401)
  assert.equal(
    (await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status,
    401
  )
})

test('auth responses are not cacheable', async () => {
  const u = await registerUser()
  const me = await request(app).get('/api/auth/me').set('Authorization', u.auth)
  assert.match(me.headers['cache-control'], /no-store/)
})

test('an account promoted on the server is an admin at the next sign-in', async () => {
  const admin = await getAdmin()
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: admin.user.email, password: admin.password })
  assert.equal(res.body.user.is_admin, true)
})

test('profile update and change-password', async () => {
  const u = await registerUser({ password: 'secret123' })
  const upd = await request(app)
    .put('/api/auth/profile')
    .set('Authorization', u.auth)
    .send({ name: 'New Name', email: u.user.email })
  assert.equal(upd.status, 200)
  assert.equal(upd.body.user.name, 'New Name')

  const wrong = await request(app)
    .post('/api/auth/change-password')
    .set('Authorization', u.auth)
    .send({ currentPassword: 'wrong', newPassword: 'another1' })
  assert.equal(wrong.status, 401)
  const short = await request(app)
    .post('/api/auth/change-password')
    .set('Authorization', u.auth)
    .send({ currentPassword: 'secret123', newPassword: '123' })
  assert.equal(short.status, 400)
  const ok = await request(app)
    .post('/api/auth/change-password')
    .set('Authorization', u.auth)
    .send({ currentPassword: 'secret123', newPassword: 'another1' })
  assert.equal(ok.status, 200)
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: u.user.email, password: 'another1' })
  assert.equal(login.status, 200)
})

test('unknown API routes return JSON 404', async () => {
  const res = await request(app).get('/api/does-not-exist')
  assert.equal(res.status, 404)
  assert.deepEqual(res.body, { code: 'not_found', message: 'Not found' })
})

test('news image proxy validates its input without touching the network', async () => {
  assert.equal((await request(app).get('/api/news/image')).status, 400)
  assert.equal((await request(app).get('/api/news/image?u=not-a-url')).status, 400)
  assert.equal(
    (
      await request(app).get(
        '/api/news/image?u=' + encodeURIComponent('https://evil.example.com/a.jpg')
      )
    ).status,
    403
  )
})

test('profile update stores the email trimmed and in lower case', async () => {
  const u = await registerUser()
  const put = (body) => request(app).put('/api/auth/profile').set('Authorization', u.auth).send(body)

  const res = await put({ name: 'Renamed', email: '  New.Address@Example.COM ' })
  assert.equal(res.status, 200)
  assert.equal(res.body.user.email, 'new.address@example.com')

  const other = await registerUser()
  const taken = await put({ name: 'Renamed', email: ` ${other.user.email.toUpperCase()} ` })
  assert.equal(taken.status, 409)

  assert.equal((await put({ name: 'Renamed', email: '   ' })).status, 400)
})

test('change-password works with the token issued before an email change', async () => {
  const u = await registerUser({ password: 'secret123' })
  const oldEmail = u.user.email
  const upd = await request(app)
    .put('/api/auth/profile')
    .set('Authorization', u.auth)
    .send({ name: u.user.name, email: 'moved@example.com' })
  assert.equal(upd.status, 200)
  const change = (currentPassword, newPassword) =>
    request(app)
      .post('/api/auth/change-password')
      .set('Authorization', u.auth)
      .send({ currentPassword, newPassword })
  assert.equal((await change('secret123', 'another1')).status, 200)

  // Somebody else takes the old address: their password must not count as the first user's
  await registerUser({ email: oldEmail, password: 'stranger1' })
  assert.equal((await change('stranger1', 'hijacked1')).status, 401)
  assert.equal((await change('another1', 'another2')).status, 200)
  const login = (email, password) => request(app).post('/api/auth/login').send({ email, password })
  assert.equal((await login('moved@example.com', 'another2')).status, 200)
  assert.equal((await login(oldEmail, 'stranger1')).status, 200)
})

test('spaces around an email do not matter at registration and sign-in', async () => {
  const register = (email) =>
    request(app).post('/api/auth/register').send({ email, name: 'Spaces', password: 'secret123' })
  const first = await register('  spaced@example.com ')
  assert.equal(first.status, 201)
  assert.equal(first.body.user.email, 'spaced@example.com')

  const again = await register(' Spaced@example.com  ')
  assert.equal(again.status, 409)
  assert.equal(again.body.code, 'email_in_use')

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: ' spaced@example.com ', password: 'secret123' })
  assert.equal(login.status, 200)

  const blank = await register('   ')
  assert.equal(blank.status, 400)
  assert.equal(blank.body.code, 'missing_fields')
})

test('a password with spaces around it works at sign-in, exactly as it was typed', async () => {
  const u = await registerUser({ password: 'secret123' })
  const change = (currentPassword, newPassword) =>
    request(app)
      .post('/api/auth/change-password')
      .set('Authorization', u.auth)
      .send({ currentPassword, newPassword })
  const login = (password) =>
    request(app).post('/api/auth/login').send({ email: u.user.email, password })

  assert.equal((await change('secret123', ' pasted123 ')).status, 200)
  assert.equal((await login(' pasted123 ')).status, 200)
  assert.equal((await login('pasted123')).status, 401)
  assert.equal((await change(' pasted123 ', 'secret456')).status, 200)
})

test('an account whose password was trimmed at registration accepts it with the spaces too', async () => {
  // The form used to send " secret123 " as "secret123"; now it sends what was typed
  const u = await registerUser({ password: 'secret123' })
  const login = (password) =>
    request(app).post('/api/auth/login').send({ email: u.user.email, password })
  assert.equal((await login('secret123')).status, 200)
  assert.equal((await login(' secret123 ')).status, 200)
  assert.equal((await login(' secret 123 ')).status, 401)
  const change = await request(app)
    .post('/api/auth/change-password')
    .set('Authorization', u.auth)
    .send({ currentPassword: ' secret123 ', newPassword: 'secret456' })
  assert.equal(change.status, 200)
})
