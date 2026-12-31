// Deleting forum messages (their author or an administrator) and threads (an administrator).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import request from 'supertest'
import { app, db, uploadsDir, registerUser, getAdmin, cleanupUploads } from './helpers.js'

after(cleanupUploads)

const stored = () => fs.readdirSync(uploadsDir).sort()
const rows = (table) => new Promise((resolve, reject) => db.get(`SELECT COUNT(1) AS n FROM ${table}`, (e, r) => (e ? reject(e) : resolve(r.n))))
const del = (url, user) => {
  const req = request(app).delete(url)
  return user ? req.set('Authorization', user.auth) : req
}

async function newThread(user, title = 'Thread to clean') {
  return (await request(app).post('/api/forum/threads').set('Authorization', user.auth).send({ title })).body.thread
}
async function newPost(user, threadId, content, file) {
  const req = request(app).post(`/api/forum/threads/${threadId}/posts`).set('Authorization', user.auth).field('content', content)
  if (file) req.attach('files', Buffer.from(file), { filename: `${file}.pdf`, contentType: 'application/pdf' })
  const res = await req
  assert.equal(res.status, 201)
  return res.body.postId
}
const read = async (id) => (await request(app).get(`/api/forum/threads/${id}`)).body

test('an author deletes an own message with its files; the thread counters follow', async () => {
  const [author, other] = [await registerUser(), await registerUser()]
  const thread = await newThread(author)
  const first = await newPost(other, thread.id, 'first', 'one')
  const before = stored()
  await new Promise((resolve) => setTimeout(resolve, 5))
  const second = await newPost(author, thread.id, 'second', 'two')
  await request(app).post(`/api/forum/posts/${second}/react`).set('Authorization', other.auth).send({ type: 'like' })

  assert.equal((await del(`/api/forum/posts/${second}`, author)).status, 200)
  const after = await read(thread.id)
  assert.deepEqual(after.posts.map((p) => p.id), [first])
  assert.equal(after.thread.posts_count, 1)
  assert.equal(after.thread.last_post_at, after.posts[0].created_at)
  assert.deepEqual(stored(), before)
  assert.equal(await rows('forum_reactions'), 0)
  assert.equal((await del(`/api/forum/posts/${second}`, author)).status, 404)

  await del(`/api/forum/posts/${first}`, other)
  const empty = (await read(thread.id)).thread
  assert.equal(empty.posts_count, 0)
  assert.equal(empty.last_post_at, empty.created_at)
})

test('nobody else can delete a message, an administrator can', async () => {
  const [author, starter, admin] = [await registerUser(), await registerUser(), await getAdmin()]
  const thread = await newThread(starter)
  const id = await newPost(author, thread.id, 'mine', 'kept')
  const before = stored()
  assert.equal((await del(`/api/forum/posts/${id}`)).status, 401)
  // The person who started the thread has no rights over the messages of others
  assert.equal((await del(`/api/forum/posts/${id}`, starter)).status, 403)
  assert.equal((await del('/api/forum/posts/abc', author)).status, 400)
  assert.deepEqual(stored(), before)
  assert.equal((await read(thread.id)).posts.length, 1)
  assert.equal((await del(`/api/forum/posts/${id}`, admin)).status, 200)
  assert.equal((await read(thread.id)).posts.length, 0)
})

test('only an administrator deletes a thread, with its messages, likes and files', async () => {
  const [author, admin] = [await registerUser(), await getAdmin()]
  const kept = await newThread(author, 'Another thread')
  await newPost(author, kept.id, 'stays', 'stays')
  const before = stored()
  const counts = async () => Promise.all(['forum_threads', 'forum_posts', 'forum_post_files', 'forum_reactions', 'forum_thread_likes'].map(rows))
  const countsBefore = await counts()

  const thread = await newThread(author)
  const post = await newPost(author, thread.id, 'a', 'a')
  await newPost(admin, thread.id, 'b', 'b')
  await request(app).post(`/api/forum/posts/${post}/react`).set('Authorization', admin.auth).send({ type: 'like' })
  await request(app).post(`/api/forum/threads/${thread.id}/like`).set('Authorization', admin.auth)

  assert.equal((await del(`/api/forum/threads/${thread.id}`)).status, 401)
  assert.equal((await del(`/api/forum/threads/${thread.id}`, author)).status, 403)
  assert.equal((await del('/api/forum/threads/abc', admin)).status, 400)
  assert.equal((await read(thread.id)).posts.length, 2)

  assert.equal((await del(`/api/forum/threads/${thread.id}`, admin)).status, 200)
  assert.equal((await request(app).get(`/api/forum/threads/${thread.id}`)).status, 404)
  assert.equal((await del(`/api/forum/threads/${thread.id}`, admin)).status, 404)
  assert.deepEqual(stored(), before)
  assert.deepEqual(await counts(), countsBefore)
})

test('a thread deleted while messages with files are being posted leaves no file on disk', async () => {
  const [author, admin] = [await registerUser(), await getAdmin()]
  const before = stored()
  for (let round = 0; round < 40; round += 1) {
    const thread = await newThread(author)
    const post = request(app).post(`/api/forum/threads/${thread.id}/posts`).set('Authorization', author.auth)
    for (let i = 0; i < 10; i += 1) post.attach('files', Buffer.from('content'), { filename: `${i}.pdf`, contentType: 'application/pdf' })
    const [posted, deleted] = await Promise.all([
      post.then((res) => res.status),
      new Promise((resolve) => setTimeout(resolve, 3 + (round % 12))).then(() => del(`/api/forum/threads/${thread.id}`, admin)),
    ])
    assert.ok(posted === 201 || posted === 404, `unexpected status ${posted}`)
    assert.equal(deleted.status, 200)
  }
  assert.deepEqual(stored(), before)
})
