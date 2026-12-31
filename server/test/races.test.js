// Two people take the same address at the same moment: the second one gets a clear answer.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, registerUser, cleanupUploads } from './helpers.js'

after(cleanupUploads)

const outcome = (responses) => responses.map((r) => `${r.status} ${r.body.code ?? 'ok'}`).sort()

test('simultaneous registrations of one address: one account and one 409', async () => {
  const register = () =>
    request(app).post('/api/auth/register').send({ email: 'twice@example.com', name: 'Twice', password: 'secret123' })
  assert.deepEqual(outcome(await Promise.all([register(), register()])), ['201 ok', '409 email_in_use'])
})

test('simultaneous profile updates to one address: one of them gets 409', async () => {
  const users = [await registerUser(), await registerUser()]
  const update = (u) =>
    request(app)
      .put('/api/auth/profile')
      .set('Authorization', u.auth)
      .send({ name: 'Same', email: 'same@example.com' })
  assert.deepEqual(outcome(await Promise.all(users.map(update))), ['200 ok', '409 email_in_use'])
})
