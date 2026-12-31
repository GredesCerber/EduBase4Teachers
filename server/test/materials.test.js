import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import request from 'supertest'
import {
  app,
  uploadsDir,
  registerUser,
  getAdmin,
  createMaterial,
  cleanupUploads,
  db,
} from './helpers.js'

after(cleanupUploads)

test('creating a material needs auth, fields and a file', async () => {
  const noAuth = await request(app).post('/api/materials').field('title', 'x')
  assert.equal(noAuth.status, 401)

  const u = await registerUser()
  const noFile = await request(app)
    .post('/api/materials')
    .set('Authorization', u.auth)
    .field('title', 'T')
    .field('subject', 'S')
    .field('grade', '5')
    .field('type', 'Конспект')
  assert.equal(noFile.status, 400)

  const noFields = await request(app)
    .post('/api/materials')
    .set('Authorization', u.auth)
    .attach('file', Buffer.from('%PDF'), { filename: 'a.pdf', contentType: 'application/pdf' })
  assert.equal(noFields.status, 400)

  const badType = await createMaterial(
    u,
    {},
    { name: 'run.exe', type: 'application/x-msdownload', content: 'MZ' }
  )
  assert.equal(badType.status, 400)
})

test('create with upload stores the file and returns the material', async () => {
  const u = await registerUser()
  const res = await createMaterial(u, { title: 'Дроби', description: 'Урок про дроби' })
  assert.equal(res.status, 201)
  const m = res.body.material
  assert.equal(m.title, 'Дроби')
  assert.equal(m.user_id, u.user.id)
  assert.equal(m.author_name, u.user.name)
  assert.equal(m.file_name, 'plan.pdf')
  assert.match(m.file_url, /\/uploads\/\d+_____plan\.pdf$/)
  const stored = path.join(uploadsDir, path.basename(m.file_url))
  assert.ok(fs.existsSync(stored))

  const served = await request(app).get('/uploads/' + path.basename(m.file_url))
  assert.equal(served.status, 200)
})

test('a file link is a path that opens the file, whatever the name and the stored address', async () => {
  const u = await registerUser()
  for (const name of ['C# basics.pdf', '100% result.pdf', 'Дроби 5 класс.pdf']) {
    const m = (await createMaterial(u, {}, { name, type: 'application/pdf', content: `%PDF ${name}` })).body.material
    const link = async () => {
      const mine = await request(app).get('/api/materials/mine').set('Authorization', u.auth)
      return mine.body.materials.find((x) => x.id === m.id).file_url
    }
    const opens = async (url) => {
      const res = await request(app).get(url)
      assert.equal(res.status, 200, url)
      assert.equal(res.body.toString(), `%PDF ${name}`)
    }
    assert.match(m.file_url, /^\/uploads\/[^/#?]+$/)
    assert.equal(await link(), m.file_url)
    await opens(m.file_url)
    await opens(`/api/materials/${m.id}/download`)

    // Earlier versions stored the address of the server too
    const file = decodeURIComponent(path.basename(m.file_url))
    await new Promise((resolve, reject) =>
      db.run('UPDATE materials SET file_url = ? WHERE id = ?', [`http://127.0.0.1:4000/uploads/${file}`, m.id], (e) =>
        e ? reject(e) : resolve()
      )
    )
    assert.equal(await link(), m.file_url)
    await opens(`/api/materials/${m.id}/download`)
    const del = await request(app).delete(`/api/materials/${m.id}`).set('Authorization', u.auth)
    assert.equal(del.status, 200)
    assert.ok(!fs.existsSync(path.join(uploadsDir, file)))
  }
})

test('list, filter, search and mine', async () => {
  const u = await registerUser()
  await createMaterial(u, {
    title: 'Quadratic equations',
    subject: 'Алгебра',
    grade: '8',
    description: 'Discriminant basics',
  })
  await createMaterial(u, { title: 'Photosynthesis', subject: 'Биология', grade: '6' })

  const all = await request(app).get('/api/materials')
  assert.equal(all.status, 200)
  assert.ok(all.body.materials.length >= 2)
  assert.ok(Array.isArray(all.body.materials[0].attachments))

  const bySubject = await request(app).get('/api/materials').query({ subject: 'Биология' })
  assert.ok(bySubject.body.materials.length >= 1)
  assert.ok(bySubject.body.materials.every((m) => m.subject === 'Биология'))

  const search = await request(app).get('/api/materials').query({ q: 'quadr' })
  assert.equal(search.body.materials.length, 1)
  assert.equal(search.body.materials[0].title, 'Quadratic equations')

  const searchDesc = await request(app).get('/api/materials').query({ q: 'discriminant' })
  assert.equal(searchDesc.body.materials.length, 1)

  const none = await request(app).get('/api/materials').query({ q: 'zzzznothing' })
  assert.equal(none.body.materials.length, 0)

  const mine = await request(app).get('/api/materials/mine').set('Authorization', u.auth)
  assert.equal(mine.status, 200)
  assert.equal(mine.body.materials.length, 2)
  assert.equal((await request(app).get('/api/materials/mine')).status, 401)
})

test('update: owner can, another user cannot; bad and unknown ids', async () => {
  const owner = await registerUser()
  const other = await registerUser()
  const created = (await createMaterial(owner, { title: 'Old title' })).body.material

  const denied = await request(app)
    .put(`/api/materials/${created.id}`)
    .set('Authorization', other.auth)
    .field('title', 'Hacked')
  assert.equal(denied.status, 403)

  const ok = await request(app)
    .put(`/api/materials/${created.id}`)
    .set('Authorization', owner.auth)
    .field('title', 'New title')
  assert.equal(ok.status, 200)
  assert.equal(ok.body.material.title, 'New title')
  assert.equal(ok.body.material.subject, created.subject)

  const missing = await request(app)
    .put('/api/materials/999999')
    .set('Authorization', owner.auth)
    .field('title', 'x')
  assert.equal(missing.status, 404)
  const badId = await request(app)
    .put('/api/materials/abc')
    .set('Authorization', owner.auth)
    .field('title', 'x')
  assert.equal(badId.status, 400)
})

test('an admin can edit and delete any material', async () => {
  const owner = await registerUser()
  const admin = await getAdmin()
  const m = (await createMaterial(owner)).body.material

  const edit = await request(app)
    .put(`/api/materials/${m.id}`)
    .set('Authorization', admin.auth)
    .field('title', 'Edited by admin')
  assert.equal(edit.status, 200)
  assert.equal(edit.body.material.title, 'Edited by admin')
  const del = await request(app).delete(`/api/materials/${m.id}`).set('Authorization', admin.auth)
  assert.equal(del.status, 200)
})

test('delete: owner can, another user cannot; file leaves the disk', async () => {
  const owner = await registerUser()
  const other = await registerUser()
  const m = (await createMaterial(owner)).body.material
  const stored = path.join(uploadsDir, path.basename(m.file_url))
  assert.ok(fs.existsSync(stored))

  assert.equal((await request(app).delete(`/api/materials/${m.id}`)).status, 401)
  assert.equal(
    (await request(app).delete(`/api/materials/${m.id}`).set('Authorization', other.auth)).status,
    403
  )
  assert.ok(fs.existsSync(stored))

  const del = await request(app).delete(`/api/materials/${m.id}`).set('Authorization', owner.auth)
  assert.equal(del.status, 200)
  assert.ok(!fs.existsSync(stored))
  assert.equal(
    (await request(app).delete(`/api/materials/${m.id}`).set('Authorization', owner.auth)).status,
    404
  )
})

test('favorites: add, list, remove', async () => {
  const author = await registerUser()
  const fan = await registerUser()
  const m = (await createMaterial(author, { title: 'Favourite me' })).body.material

  assert.equal((await request(app).post(`/api/materials/${m.id}/favorite`)).status, 401)
  assert.equal(
    (await request(app).post('/api/materials/999999/favorite').set('Authorization', fan.auth))
      .status,
    404
  )

  const add = await request(app)
    .post(`/api/materials/${m.id}/favorite`)
    .set('Authorization', fan.auth)
  assert.equal(add.status, 200)
  // adding twice is harmless
  assert.equal(
    (await request(app).post(`/api/materials/${m.id}/favorite`).set('Authorization', fan.auth))
      .status,
    200
  )

  const list = await request(app).get('/api/materials/favorites').set('Authorization', fan.auth)
  assert.equal(list.status, 200)
  assert.deepEqual(
    list.body.materials.map((x) => x.id),
    [m.id]
  )

  const viaFilter = await request(app)
    .get('/api/materials')
    .query({ favorite: '1' })
    .set('Authorization', fan.auth)
  assert.deepEqual(
    viaFilter.body.materials.map((x) => x.id),
    [m.id]
  )

  const rm = await request(app)
    .delete(`/api/materials/${m.id}/favorite`)
    .set('Authorization', fan.auth)
  assert.equal(rm.status, 200)
  const afterRemove = await request(app)
    .get('/api/materials/favorites')
    .set('Authorization', fan.auth)
  assert.equal(afterRemove.body.materials.length, 0)
})

test('view counter and stats', async () => {
  const u = await registerUser()
  const m = (await createMaterial(u, { title: 'Stats subject' })).body.material
  assert.equal((await request(app).post(`/api/materials/${m.id}/view`)).status, 200)
  assert.equal((await request(app).post('/api/materials/999999/view')).status, 404)
  const stats = await request(app).get('/api/stats')
  assert.equal(stats.status, 200)
  assert.ok(stats.body.total >= 1)
  const row = stats.body.latest.find((x) => x.id === m.id)
  assert.equal(row.views, 1)
})

test('download: main file keeps its name and counts downloads', async () => {
  const u = await registerUser()
  const m = (
    await createMaterial(
      u,
      { title: 'Downloadable' },
      { name: 'урок.pdf', type: 'application/pdf', content: '%PDF-1.4 body' }
    )
  ).body.material

  const dl = await request(app).get(`/api/materials/${m.id}/download`)
  assert.equal(dl.status, 200)
  assert.match(dl.headers['content-disposition'], /attachment/)
  assert.match(decodeURIComponent(dl.headers['content-disposition']), /урок\.pdf/)
  assert.equal(dl.body.toString(), '%PDF-1.4 body')

  assert.equal((await request(app).get('/api/materials/999999/download')).status, 404)

  const stats = await request(app).get('/api/stats')
  assert.equal(stats.body.latest.find((x) => x.id === m.id).downloads, 1)
})

test('attachments: upload, list, download and delete', async () => {
  const owner = await registerUser()
  const other = await registerUser()
  const m = (await createMaterial(owner)).body.material

  const denied = await request(app)
    .post(`/api/materials/${m.id}/files`)
    .set('Authorization', other.auth)
    .attach('files', Buffer.from('x'), { filename: 'x.png', contentType: 'image/png' })
  assert.equal(denied.status, 403)

  const up = await request(app)
    .post(`/api/materials/${m.id}/files`)
    .set('Authorization', owner.auth)
    .attach('files', Buffer.from('PNGDATA'), { filename: 'pic.png', contentType: 'image/png' })
  assert.equal(up.status, 201)
  assert.equal(up.body.files.length, 1)
  const fileId = up.body.files[0].id

  const list = await request(app).get(`/api/materials/${m.id}/files`)
  assert.equal(list.body.files.length, 1)

  const dl = await request(app).get(`/api/files/${fileId}/download`)
  assert.equal(dl.status, 200)
  assert.match(dl.headers['content-disposition'], /pic\.png/)

  assert.equal(
    (await request(app).delete(`/api/files/${fileId}`).set('Authorization', other.auth)).status,
    403
  )
  const del = await request(app).delete(`/api/files/${fileId}`).set('Authorization', owner.auth)
  assert.equal(del.status, 200)
  assert.equal((await request(app).get(`/api/files/${fileId}/download`)).status, 404)
})

test('a failed create leaves no uploaded files behind', async () => {
  const u = await registerUser()
  const before = fs.readdirSync(uploadsDir).sort()

  const missingTitle = await createMaterial(u, { title: '' })
  assert.equal(missingTitle.status, 400)
  assert.deepEqual(fs.readdirSync(uploadsDir).sort(), before)

  const run = (sql) =>
    new Promise((resolve, reject) => db.run(sql, (err) => (err ? reject(err) : resolve())))
  await run(
    `CREATE TEMP TRIGGER fail_insert BEFORE INSERT ON materials BEGIN SELECT RAISE(ABORT, 'forced'); END`
  )
  try {
    const dbError = await createMaterial(u)
    assert.equal(dbError.status, 500)
    assert.deepEqual(fs.readdirSync(uploadsDir).sort(), before)
  } finally {
    await run('DROP TRIGGER fail_insert')
  }
})

test('an extra main file that cannot be recorded is removed from disk', async () => {
  const u = await registerUser()
  const before = fs.readdirSync(uploadsDir).length
  const run = (sql) =>
    new Promise((resolve, reject) => db.run(sql, (err) => (err ? reject(err) : resolve())))
  await run(
    `CREATE TEMP TRIGGER fail_file BEFORE INSERT ON material_files BEGIN SELECT RAISE(ABORT, 'forced'); END`
  )
  try {
    const res = await request(app)
      .post('/api/materials')
      .set('Authorization', u.auth)
      .field('title', 'Two mains')
      .field('subject', 'Математика')
      .field('grade', '5')
      .field('type', 'Конспект')
      .attach('file', Buffer.from('%PDF one'), { filename: 'one.pdf', contentType: 'application/pdf' })
      .attach('file', Buffer.from('%PDF two'), { filename: 'two.pdf', contentType: 'application/pdf' })
    assert.equal(res.status, 201)
    assert.equal(fs.readdirSync(uploadsDir).length, before + 1)
  } finally {
    await run('DROP TRIGGER fail_file')
  }
})

test('a new material shows the current author name, not the one in the token', async () => {
  const u = await registerUser({ name: 'Old Name' })
  await request(app)
    .put('/api/auth/profile')
    .set('Authorization', u.auth)
    .send({ name: 'New Name', email: u.user.email })
  const res = await createMaterial(u)
  assert.equal(res.status, 201)
  assert.equal(res.body.material.author_name, 'New Name')
})

const pdf = (name) => [Buffer.from('%PDF'), { filename: name, contentType: 'application/pdf' }]

for (const route of ['files', 'mains']) {
  test(`a rejected upload to /materials/:id/${route} leaves no files behind`, async () => {
    const owner = await registerUser()
    const other = await registerUser()
    const m = (await createMaterial(owner)).body.material
    const before = fs.readdirSync(uploadsDir).sort()
    const upload = (user, id) =>
      request(app)
        .post(`/api/materials/${id}/${route}`)
        .set('Authorization', user.auth)
        .attach('files', ...pdf('one.pdf'))
        .attach('files', ...pdf('two.pdf'))

    for (const [user, id, status, code] of [
      [other, m.id, 403, 'forbidden'],
      [owner, 999999, 404, 'not_found'],
      [owner, 'abc', 400, 'invalid_id'],
    ]) {
      const res = await upload(user, id)
      assert.equal(res.status, status)
      assert.equal(res.body.code, code)
      assert.deepEqual(fs.readdirSync(uploadsDir).sort(), before, code)
    }

    const badType = await upload(owner, m.id).attach('files', Buffer.from('MZ'), {
      filename: 'run.exe',
      contentType: 'application/x-msdownload',
    })
    assert.equal(badType.body.code, 'unsupported_file_type')
    assert.deepEqual(fs.readdirSync(uploadsDir).sort(), before, 'unsupported_file_type')
  })

  test(`/materials/:id/${route} stores all files of a request or none`, async () => {
    const owner = await registerUser()
    const m = (await createMaterial(owner)).body.material
    const before = fs.readdirSync(uploadsDir).sort()
    const upload = () =>
      request(app)
        .post(`/api/materials/${m.id}/${route}`)
        .set('Authorization', owner.auth)
        .attach('files', ...pdf('one.pdf'))
        .attach('files', ...pdf('two.pdf'))
    const stored = async () => (await request(app).get(`/api/materials/${m.id}/files`)).body.files
    const run = (sql) =>
      new Promise((resolve, reject) => db.run(sql, (err) => (err ? reject(err) : resolve())))

    await run(
      `CREATE TEMP TRIGGER fail_second BEFORE INSERT ON material_files WHEN new.file_name = 'two.pdf' BEGIN SELECT RAISE(ABORT, 'forced'); END`
    )
    try {
      assert.equal((await upload()).status, 500)
      assert.deepEqual(await stored(), [])
      assert.deepEqual(fs.readdirSync(uploadsDir).sort(), before)
    } finally {
      await run('DROP TRIGGER fail_second')
    }

    const ok = await upload()
    assert.equal(ok.status, 201)
    assert.deepEqual(ok.body.files.map((f) => f.file_name), ['one.pdf', 'two.pdf'])
    for (const f of ok.body.files) {
      assert.equal(f.material_id, m.id)
      assert.equal(f.is_main, route === 'mains' ? 1 : 0)
      assert.ok(fs.existsSync(path.join(uploadsDir, path.basename(f.file_url))))
    }
    const byId = (a, b) => a.id - b.id
    assert.deepEqual((await stored()).sort(byId), ok.body.files.sort(byId))
  })
}

test('two files with the same name, uploaded in the same millisecond, are both kept', async (t) => {
  const owner = await registerUser()
  const m = (await createMaterial(owner)).body.material
  const now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const named = { filename: 'same.pdf', contentType: 'application/pdf' }
  const res = await request(app)
    .post(`/api/materials/${m.id}/files`)
    .set('Authorization', owner.auth)
    .attach('files', Buffer.from('first'), named)
    .attach('files', Buffer.from('second'), named)
  assert.equal(res.status, 201)
  const contents = res.body.files.map((f) => fs.readFileSync(path.join(uploadsDir, path.basename(f.file_url)), 'utf8'))
  assert.deepEqual(contents, ['first', 'second'])
})

test('search accepts hyphens, stray punctuation and the words AND, OR, NOT', async () => {
  const u = await registerUser()
  await createMaterial(u, { title: 'Мини-проект по экологии' })
  await createMaterial(u, { title: 'Past Simple - test' })
  await createMaterial(u, { title: 'Hedgehogs and squirrels' })
  const titles = async (q) => {
    const res = await request(app).get('/api/materials').query({ q })
    assert.equal(res.status, 200, q)
    return res.body.materials.map((m) => m.title)
  }

  for (const q of ['мини-проект', 'мини-', 'Мини-про', 'проект*']) {
    assert.deepEqual(await titles(q), ['Мини-проект по экологии'], q)
  }
  assert.deepEqual(await titles('Past Simple - test'), ['Past Simple - test'])
  assert.deepEqual(await titles('hedgehogs AND squirrels'), ['Hedgehogs and squirrels'])
  assert.deepEqual(await titles('hedgehogs OR'), [])
  assert.deepEqual(await titles('NOT squirrels'), [])
  // Nothing to search for: the same list as without a query
  assert.ok((await titles('-')).length >= 3)
  assert.ok((await titles('* "')).length >= 3)
})
