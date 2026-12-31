// Requests that arrive at the same moment: the second one gets a clear answer.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import request from 'supertest'
import { app, uploadsDir, registerUser, createMaterial, cleanupUploads } from './helpers.js'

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

test('simultaneous deletions of the files of a material always leave one', async () => {
  const owner = await registerUser()
  const send = (method, url) => request(app)[method](url).set('Authorization', owner.auth)
  // A material with its main file and one more
  const twoFiles = async () => {
    const m = (await createMaterial(owner)).body.material
    const added = await send('post', `/api/materials/${m.id}/files`).attach('files', Buffer.from('two'), { filename: 'two.pdf', contentType: 'application/pdf' })
    return { id: m.id, extra: added.body.files[0].id }
  }
  const filesOf = async (id) => {
    const { materials } = (await send('get', '/api/materials/mine')).body
    const m = materials.find((x) => x.id === id)
    return [m, ...m.attachments].map((f) => f.file_url).filter(Boolean)
  }
  const onDisk = (url) => fs.existsSync(path.join(uploadsDir, decodeURIComponent(path.basename(url))))

  const main = await twoFiles()
  const both = [send('delete', `/api/materials/${main.id}/main`), send('delete', `/api/files/${main.extra}`)]
  assert.deepEqual(outcome(await Promise.all(both)), ['200 ok', '400 last_file'])
  assert.deepEqual((await filesOf(main.id)).map(onDisk), [true])

  // The same with two files that are both additional ones
  const extras = await twoFiles()
  const more = await send('post', `/api/materials/${extras.id}/files`).attach('files', Buffer.from('three'), { filename: 'three.pdf', contentType: 'application/pdf' })
  assert.equal((await send('delete', `/api/materials/${extras.id}/main`)).status, 200)
  const pair = [extras.extra, more.body.files[0].id].map((id) => send('delete', `/api/files/${id}`))
  assert.deepEqual(outcome(await Promise.all(pair)), ['200 ok', '400 last_file'])
  assert.deepEqual((await filesOf(extras.id)).map(onDisk), [true])

  // And with another file becoming the main one meanwhile
  const swapped = await twoFiles()
  await Promise.all([send('delete', `/api/materials/${swapped.id}/main`), send('post', `/api/materials/${swapped.id}/files/${swapped.extra}/make-main`)])
  assert.deepEqual((await filesOf(swapped.id)).map(onDisk), [true])
})
