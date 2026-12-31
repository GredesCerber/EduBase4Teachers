// What happens to uploaded files when a request is refused, a session has ended or a name is unusual.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { Readable } from 'node:stream'
import request from 'supertest'
import { app, uploadsDir, registerUser, createMaterial, cleanupUploads, db } from './helpers.js'

after(cleanupUploads)

const pdf = (filename) => ({ filename, contentType: 'application/pdf' })
const stored = () => fs.readdirSync(uploadsDir).sort()
const diskPath = (fileUrl) => path.join(uploadsDir, decodeURIComponent(path.basename(fileUrl)))
const binary = (req) =>
  req.buffer(true).parse((res, cb) => {
    const chunks = []
    res.on('data', (c) => chunks.push(c))
    res.on('end', () => cb(null, Buffer.concat(chunks)))
  })

test('a refused material update or forum post leaves no file behind', async () => {
  const owner = await registerUser()
  const stranger = await registerUser()
  const m = (await createMaterial(owner)).body.material
  const before = stored()
  const put = (id, user) =>
    request(app)
      .put(`/api/materials/${id}`)
      .set('Authorization', user.auth)
      .attach('file', Buffer.from('new'), pdf('new.pdf'))

  assert.equal((await put(m.id, stranger)).status, 403)
  assert.equal((await put(999999, owner)).status, 404)
  assert.equal((await put('abc', owner)).status, 400)
  const post = await request(app)
    .post('/api/forum/threads/abc/posts')
    .set('Authorization', owner.auth)
    .attach('files', Buffer.from('new'), pdf('new.pdf'))
  assert.equal(post.status, 400)
  assert.deepEqual(stored(), before)
})

test('a failed update keeps the old main file, a successful one replaces it', async () => {
  const owner = await registerUser()
  const m = (await createMaterial(owner)).body.material
  const before = stored()
  const put = () =>
    request(app)
      .put(`/api/materials/${m.id}`)
      .set('Authorization', owner.auth)
      .attach('file', Buffer.from('replacement'), pdf('new.pdf'))

  await new Promise((resolve, reject) =>
    db.run(
      `CREATE TRIGGER fail_update BEFORE UPDATE ON materials BEGIN SELECT RAISE(ABORT, 'test'); END`,
      (e) => (e ? reject(e) : resolve())
    )
  )
  try {
    assert.equal((await put()).status, 500)
  } finally {
    await new Promise((resolve) => db.run('DROP TRIGGER fail_update', resolve))
  }
  assert.deepEqual(stored(), before)

  const ok = await put()
  assert.equal(ok.status, 200)
  assert.equal(fs.readFileSync(diskPath(ok.body.material.file_url), 'utf8'), 'replacement')
  assert.equal(stored().length, before.length)
  assert.equal(fs.existsSync(diskPath(m.file_url)), false)
})

test('a material cannot get a blank title', async () => {
  const owner = await registerUser()
  const created = await createMaterial(owner, { title: '   ' })
  assert.equal(created.status, 400)
  assert.equal(created.body.code, 'missing_fields')

  const m = (await createMaterial(owner, { title: 'Named' })).body.material
  const res = await request(app)
    .put(`/api/materials/${m.id}`)
    .set('Authorization', owner.auth)
    .send({ title: '  ' })
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'missing_fields')
  const mine = await request(app).get('/api/materials/mine').set('Authorization', owner.auth)
  assert.equal(mine.body.materials[0].title, 'Named')
})

test('a file with a long Cyrillic name is stored and keeps its name', async () => {
  const owner = await registerUser()
  // 250 bytes in UTF-8: a valid file name on every system
  const name = `${'Ж'.repeat(123)}.pdf`
  const res = await createMaterial(owner, {}, { name, content: 'long', type: 'application/pdf' })
  assert.equal(res.status, 201)
  assert.equal(res.body.material.file_name, name)
  assert.match(res.body.material.file_url, /\.pdf$/)
  const download = await binary(request(app).get(`/api/materials/${res.body.material.id}/download`))
  assert.equal(download.status, 200)
  assert.equal(download.body.toString(), 'long')
  assert.ok(download.headers['content-disposition'].includes(encodeURIComponent(name)))
})

test('a long name without an extension is shortened at the end, not at the beginning', async () => {
  const owner = await registerUser()
  const res = await createMaterial(owner, {}, { name: `1. ${'Ж'.repeat(120)}`, content: 'x', type: 'application/pdf' })
  assert.equal(res.status, 201)
  assert.match(path.basename(diskPath(res.body.material.file_url)), /^\d+_____1\. Ж+$/)
})

test('a forum attachment is downloaded under its own name', async () => {
  const u = await registerUser()
  const thread = (
    await request(app).post('/api/forum/threads').set('Authorization', u.auth).send({ title: 'Files' })
  ).body.thread
  const name = 'План урока.txt'
  await request(app)
    .post(`/api/forum/threads/${thread.id}/posts`)
    .set('Authorization', u.auth)
    .attach('files', Buffer.from('text'), { filename: name, contentType: 'text/plain' })
  const { posts } = (await request(app).get(`/api/forum/threads/${thread.id}`)).body
  const url = '/uploads/' + encodeURIComponent(path.basename(diskPath(posts[0].files[0].file_url)))
  const res = await binary(request(app).get(url))
  assert.equal(res.status, 200)
  assert.match(res.headers['content-disposition'], /^attachment;/)
  assert.ok(res.headers['content-disposition'].endsWith(`filename*=UTF-8''${encodeURIComponent(name)}`))
})

test('a large upload with an ended session is read to the end and then answered with 401', async () => {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    const answer = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path: '/api/materials',
          method: 'POST',
          agent: false,
          headers: { Authorization: 'Bearer ended', 'Content-Type': 'multipart/form-data; boundary=B', Connection: 'close' },
        },
        (res) => resolve({ status: res.statusCode, allSent: req.writableFinished })
      )
      req.on('error', reject)
      // In small pieces, as a proxy passes on a file
      const piece = Buffer.alloc(64 * 1024)
      Readable.from(Array.from({ length: 240 }, () => piece)).pipe(req)
    })
    // A proxy (Vite, for one) turns an answer in the middle of a file into 502
    assert.deepEqual(answer, { status: 401, allSent: true })
  } finally {
    server.close()
  }
})

// Ten files of 20 MB with their fields are the largest allowed request
const MB = 1024 * 1024
const ALLOWED = 201 * MB
const ABOVE_ALLOWED = 211 * MB

// Starts an upload, sends `size` bytes of it, does not end it and waits for the answer and the closed connection.
// `declared` is its Content-Length; without one it is sent in chunks.
async function unfinishedUpload({ path: url, auth, declared, size, type = 'application/x-unknown', contentType = 'multipart/form-data; boundary=B' }) {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const socket = net.connect(server.address().port, '127.0.0.1')
  try {
    let answer = ''
    socket.on('data', (d) => (answer += d))
    socket.on('error', () => {})
    const closed = new Promise((resolve) => socket.once('close', () => resolve('closed')))
    // The callback of a write may not come once the server stops reading
    const send = (data) => Promise.race([closed, new Promise((resolve) => socket.write(data, resolve))])
    const piece = (data) => (declared ? data : Buffer.concat([Buffer.from(`${data.length.toString(16)}\r\n`), data, Buffer.from('\r\n')]))
    await send(
      `POST ${url} HTTP/1.1\r\nHost: localhost\r\nAuthorization: ${auth}\r\n` +
        `Content-Type: ${contentType}\r\n${declared ? `Content-Length: ${declared}` : 'Transfer-Encoding: chunked'}\r\n\r\n`
    )
    await send(piece(Buffer.from(`--B\r\nContent-Disposition: form-data; name="files"; filename="a.bin"\r\nContent-Type: ${type}\r\n\r\n`)))
    const zeros = piece(Buffer.alloc(MB))
    let sent = 0
    for (; sent < size && !socket.destroyed; sent += MB) await send(zeros)
    let timer
    const state = await Promise.race([closed, new Promise((resolve) => (timer = setTimeout(resolve, 10_000, 'open')))])
    clearTimeout(timer)
    const [head, body = ''] = answer.split('\r\n\r\n')
    return { state, sent, status: Number(head.split(' ')[1]) || null, code: body.match(/"code":"(\w+)"/)?.[1] ?? null }
  } finally {
    socket.destroy()
    server.close()
  }
}

test('an upload above the allowed size that does not end is answered and the connection closes', async () => {
  const user = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'Sizes' })).body.thread
  const before = stored()
  const url = `/api/forum/threads/${thread.id}/posts`
  const ended = { path: '/api/materials', auth: 'Bearer ended' }
  const signedIn = { path: url, auth: user.auth }
  const unauthorized = { state: 'closed', status: 401, code: 'unauthorized' }
  const tooLarge = { state: 'closed', status: 400, code: 'file_too_large' }

  const answers = await Promise.all([
    // The size is known from the headers
    unfinishedUpload({ ...ended, declared: ABOVE_ALLOWED, size: 0 }),
    unfinishedUpload({ ...signedIn, declared: ABOVE_ALLOWED, size: 0 }),
    unfinishedUpload({ ...signedIn, declared: ABOVE_ALLOWED, size: 5 * MB, type: 'text/plain' }),
    // The size is known only from the bytes received
    unfinishedUpload({ ...ended, size: ABOVE_ALLOWED }),
    // Also when the type (unknown) or the size of a file was already refused
    unfinishedUpload({ ...signedIn, size: ABOVE_ALLOWED }),
    unfinishedUpload({ ...signedIn, size: ABOVE_ALLOWED, type: 'text/plain' }),
  ])
  assert.deepEqual(answers.map(({ state, status, code }) => ({ state, status, code })), [unauthorized, tooLarge, tooLarge, unauthorized, tooLarge, tooLarge])

  // The server goes on, and nothing of these requests is kept
  assert.equal((await request(app).get('/api/health')).status, 200)
  for (let i = 0; i < 40 && stored().length > before.length; i++) await new Promise((resolve) => setTimeout(resolve, 50))
  assert.deepEqual(stored(), before)
})

// Sends a whole request with files of the given sizes as fast as the connection takes it, without waiting for the answer
async function fullSpeedUpload({ path: url, auth, sizes, chunked = false, type = 'multipart/form-data; boundary=B' }) {
  const head = Buffer.from('--B\r\nContent-Disposition: form-data; name="files"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\n')
  const zeros = Buffer.alloc(MB)
  const parts = [...sizes.flatMap((size) => [head, ...Array(size / MB).fill(zeros), Buffer.from('\r\n')]), Buffer.from('--B--\r\n')]
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    return await new Promise((resolve, reject) => {
      const headers = { Authorization: auth, 'Content-Type': type, ...(chunked ? {} : { 'Content-Length': total }) }
      const req = http.request({ host: '127.0.0.1', port: server.address().port, path: url, method: 'POST', agent: false, headers }, (res) => {
        let body = ''
        res.on('data', (d) => (body += d))
        res.on('error', reject)
        res.on('end', () => {
          resolve({ status: res.statusCode, code: JSON.parse(body).code })
          req.destroy()
        })
      })
      req.on('error', reject)
      Readable.from(parts).pipe(req)
    })
  } finally {
    server.close()
  }
}

test('a client that sends a too large upload at full speed gets the answer', async () => {
  const user = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'Full speed' })).body.thread
  const before = stored()
  const ended = { path: '/api/materials', auth: 'Bearer ended', sizes: [300 * MB] }
  const signedIn = { path: `/api/forum/threads/${thread.id}/posts`, auth: user.auth, sizes: [300 * MB] }
  const unauthorized = { status: 401, code: 'unauthorized' }
  const refused = (code) => ({ status: 400, code })
  // Several times: a connection closed too early loses only some of the answers
  for (let i = 0; i < 3; i++) {
    for (const chunked of [false, true]) {
      assert.deepEqual(await fullSpeedUpload({ ...ended, chunked }), unauthorized)
      assert.deepEqual(await fullSpeedUpload({ ...signedIn, chunked }), refused('file_too_large'))
    }
  }
  assert.deepEqual(await fullSpeedUpload({ ...ended, type: 'application/octet-stream' }), unauthorized)
  // Each file is allowed, their number is not
  const many = [...Array(11).fill(MB), ...Array(11).fill(18 * MB)]
  for (const chunked of [false, true]) {
    assert.deepEqual(await fullSpeedUpload({ ...signedIn, chunked, sizes: many }), refused('too_many_files'))
  }
  for (let i = 0; i < 40 && stored().length > before.length; i++) await new Promise((resolve) => setTimeout(resolve, 50))
  assert.deepEqual(stored(), before)
})

test('a request that is too large is answered and its connection closes', async () => {
  const user = await registerUser()
  const ended = { path: '/api/materials', auth: 'Bearer ended', size: 500 * MB }
  for (const upload of [
    { ...ended, declared: 1000 * MB },
    { ...ended, declared: 1000 * MB, contentType: 'application/octet-stream' },
    { ...ended, contentType: 'application/octet-stream' },
    { ...ended, declared: 1000 * MB, auth: user.auth },
  ]) {
    const { state, sent } = await unfinishedUpload(upload)
    assert.equal(state, 'closed')
    // Twice the largest allowed size, and what the connection itself holds
    assert.ok(sent < 460 * MB, `${sent / MB} MB sent`)
  }
})

test('an upload of the largest allowed size with an ended session gets 401', async () => {
  const res = await request(app)
    .post('/api/materials')
    .set('Authorization', 'Bearer ended')
    .attach('file', Buffer.alloc(ALLOWED), pdf('largest.pdf'))
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'unauthorized')
})

test('an empty file is refused everywhere and nothing of the request is kept', async () => {
  const owner = await registerUser()
  const m = (await createMaterial(owner)).body.material
  const thread = await request(app).post('/api/forum/threads').set('Authorization', owner.auth).send({ title: 'Empty files' })
  const before = stored()
  const empty = Buffer.alloc(0)
  const good = Buffer.from('content')
  const post = (url, field, method = 'post') => request(app)[method](url).set('Authorization', owner.auth).attach(field, good, pdf('good.pdf'))

  const create = request(app).post('/api/materials').set('Authorization', owner.auth)
    .field({ title: 'T', subject: 'Алгебра', grade: '8', type: 'Конспект' })
  const answers = await Promise.all([
    create.attach('file', empty, pdf('empty.pdf')),
    request(app).put(`/api/materials/${m.id}`).set('Authorization', owner.auth).attach('file', empty, pdf('empty.pdf')),
    post(`/api/materials/${m.id}/files`, 'files').attach('files', empty, pdf('empty.pdf')),
    post(`/api/materials/${m.id}/mains`, 'files').attach('files', empty, pdf('empty.pdf')),
    post(`/api/forum/threads/${thread.body.thread.id}/posts`, 'files').attach('files', empty, pdf('empty.pdf')),
  ])
  for (const res of answers) {
    assert.equal(res.status, 400)
    assert.equal(res.body.code, 'empty_file')
  }
  assert.deepEqual(stored(), before)
})

test('a forum message that could not be saved leaves no file behind', async () => {
  const user = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'Failures' })).body.thread
  const before = stored()
  const run = (sql) => new Promise((resolve, reject) => db.run(sql, (e) => (e ? reject(e) : resolve())))
  const post = (id = thread.id) =>
    request(app)
      .post(`/api/forum/threads/${id}/posts`)
      .set('Authorization', user.auth)
      .field('content', 'text')
      .attach('files', Buffer.from('content'), pdf('a.pdf'))

  for (const [table, status] of [['forum_posts', 500], ['forum_post_files', 201]]) {
    await run(`CREATE TRIGGER fail_insert BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'test'); END`)
    try {
      assert.equal((await post()).status, status)
    } finally {
      await run('DROP TRIGGER fail_insert')
    }
    assert.deepEqual(stored(), before)
  }
  assert.equal((await post(999999)).status, 404)
  assert.deepEqual(stored(), before)
})

test('a saved forum message keeps its file when the thread counter cannot be updated', async () => {
  const user = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title: 'Counter' })).body.thread
  const before = stored()
  const run = (sql) => new Promise((resolve, reject) => db.run(sql, (e) => (e ? reject(e) : resolve())))
  await run(`CREATE TRIGGER fail_counter BEFORE UPDATE ON forum_threads BEGIN SELECT RAISE(ABORT, 'test'); END`)
  try {
    const res = await request(app).post(`/api/forum/threads/${thread.id}/posts`).set('Authorization', user.auth)
      .attach('files', Buffer.from('content'), pdf('kept.pdf'))
    assert.equal(res.status, 201)
  } finally {
    await run('DROP TRIGGER fail_counter')
  }
  assert.equal(stored().length, before.length + 1)
})

test('a request with files takes the text fields of the forms and refuses more or longer ones', async () => {
  const u = await registerUser()
  const thread = (await request(app).post('/api/forum/threads').set('Authorization', u.auth).send({ title: 'Long posts' })).body.thread
  const post = () => request(app).post(`/api/forum/threads/${thread.id}/posts`).set('Authorization', u.auth)
  const before = stored()

  // Every field of the largest form, and long texts
  const text = 'я'.repeat(100_000)
  const full = { title: 'All fields', description: text, link: 'https://example.com' }
  assert.equal((await createMaterial(u, full)).body.material?.description, text)
  assert.equal((await post().field('content', text)).status, 201)
  const kept = stored()
  assert.equal(kept.length, before.length + 1)

  const extra = await createMaterial(u, { ...full, more: 'x' })
  assert.deepEqual([extra.status, extra.body.code], [400, 'upload_error'])
  let many = post()
  for (let i = 0; i < 20; i++) many = many.field(`field${i}`, 'x')
  for (const req of [many, post().field('content', 'x'.repeat(300 * 1024))]) {
    const res = await req.attach('files', Buffer.from('x'), pdf('x.pdf'))
    assert.deepEqual([res.status, res.body.code], [400, 'upload_error'])
  }
  assert.deepEqual(stored(), kept)
})
