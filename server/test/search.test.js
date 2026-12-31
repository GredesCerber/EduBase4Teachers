import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, registerUser, createMaterial, cleanupUploads } from './helpers.js'

after(cleanupUploads)

test('a word with punctuation inside is found the way it is written in the title', async () => {
  const u = await registerUser()
  const title = "Let's play: Excel/Word, параграф 1.5"
  await createMaterial(u, { title })
  await createMaterial(u, { title: 'Другой материал' })
  for (const q of ["Let's", 'Let’s', 'Excel/Word', '1.5', 'Excel,Word', title]) {
    const res = await request(app).get('/api/materials').query({ q })
    assert.equal(res.status, 200, q)
    assert.deepEqual(res.body.materials.map((m) => m.title), [title], q)
  }
})
