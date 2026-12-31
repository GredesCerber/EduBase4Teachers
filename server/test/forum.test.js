import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, db, registerUser, cleanupUploads } from './helpers.js'

after(cleanupUploads)

const { initDb, createForumPost, toggleThreadLike, countThreadLikes, toggleForumReaction, listForumReactionsByPostIds } =
  await import('../db.js')

async function newThread(user, title = 'How to teach fractions?') {
  const res = await request(app)
    .post('/api/forum/threads')
    .set('Authorization', user.auth)
    .send({ title })
  assert.equal(res.status, 201)
  return res.body.thread
}

test('create thread needs auth and a title of at least 3 characters', async () => {
  const u = await registerUser()
  assert.equal(
    (await request(app).post('/api/forum/threads').send({ title: 'Hello there' })).status,
    401
  )
  assert.equal(
    (
      await request(app)
        .post('/api/forum/threads')
        .set('Authorization', u.auth)
        .send({ title: 'ab' })
    ).status,
    400
  )
  const th = await newThread(u, '  Spaced title  ')
  assert.equal(th.title, 'Spaced title')
  assert.equal(th.posts_count, 0)
})

test('list threads with search, my_like for a logged-in user', async () => {
  const u = await registerUser()
  const th = await newThread(u, 'Unique-needle thread')
  const list = await request(app).get('/api/forum/threads').query({ q: 'unique-needle' })
  assert.equal(list.status, 200)
  assert.deepEqual(
    list.body.threads.map((t) => t.id),
    [th.id]
  )
  assert.equal(list.body.threads[0].author_name, u.user.name)
  assert.equal(list.body.threads[0].my_like, undefined)

  await request(app).post(`/api/forum/threads/${th.id}/like`).set('Authorization', u.auth)
  const mine = await request(app)
    .get('/api/forum/threads')
    .query({ q: 'unique-needle' })
    .set('Authorization', u.auth)
  assert.equal(mine.body.threads[0].my_like, true)
  assert.equal(mine.body.threads[0].likes_count, 1)
})

test('search finds Russian titles in any case, also those stored by earlier versions', async () => {
  const u = await registerUser()
  const fresh = await newThread(u, 'Урок математики')
  const old = await newThread(u, 'Открытый УРОК физики')
  await new Promise((resolve, reject) =>
    db.run('UPDATE forum_threads SET title_lower = NULL WHERE id = ?', [old.id], (e) => (e ? reject(e) : resolve()))
  )
  await initDb() // the next start of the server

  const find = async (q) => (await request(app).get('/api/forum/threads').query({ q })).body.threads
  for (const q of ['урок', 'Урок', 'УРОК']) {
    assert.deepEqual((await find(q)).map((t) => t.id).sort((a, b) => a - b), [fresh.id, old.id], q)
  }
  const [exact] = await find('Урок математики')
  assert.equal(exact.title, 'Урок математики')
  assert.equal(exact.title_lower, undefined)
})

test('get thread: 404 for unknown, 400 for a non-numeric id, posts included', async () => {
  const u = await registerUser()
  assert.equal((await request(app).get('/api/forum/threads/999999')).status, 404)
  assert.equal((await request(app).get('/api/forum/threads/abc')).status, 400)

  const th = await newThread(u)
  const post = await request(app)
    .post(`/api/forum/threads/${th.id}/posts`)
    .set('Authorization', u.auth)
    .send({ content: 'First post' })
  assert.equal(post.status, 201)
  assert.ok(post.body.postId)

  const got = await request(app).get(`/api/forum/threads/${th.id}`)
  assert.equal(got.status, 200)
  assert.equal(got.body.thread.id, th.id)
  assert.equal(got.body.thread.likes_count, 0)
  assert.equal(got.body.thread.my_like, false)
  assert.equal(got.body.posts.length, 1)
  assert.equal(got.body.posts[0].content, 'First post')
  assert.deepEqual(got.body.posts[0].reactions, { likes: 0, dislikes: 0, emojis: {}, my: [] })
})

test('a long thread shows its latest 100 messages; earlier ones come with ?before', async () => {
  const u = await registerUser()
  const th = await newThread(u)
  const other = await newThread(u)
  await createForumPost({ thread_id: other.id, user_id: u.user.id, content: 'another thread' })
  for (let i = 1; i <= 205; i++) {
    await createForumPost({ thread_id: th.id, user_id: u.user.id, content: `m${i}` })
  }
  const page = async (query = {}) => {
    const res = await request(app).get(`/api/forum/threads/${th.id}`).query(query)
    assert.equal(res.status, 200)
    const { posts, has_more } = res.body
    return { first: posts[0], range: `${posts[0].content}-${posts.at(-1).content}`, count: posts.length, has_more }
  }

  const latest = await page()
  assert.deepEqual([latest.range, latest.count, latest.has_more], ['m106-m205', 100, true])
  const middle = await page({ before: latest.first.id })
  assert.deepEqual([middle.range, middle.count, middle.has_more], ['m6-m105', 100, true])
  const oldest = await page({ before: middle.first.id })
  assert.deepEqual([oldest.range, oldest.count, oldest.has_more], ['m1-m5', 5, false])

  const short = await request(app).get(`/api/forum/threads/${other.id}`)
  assert.deepEqual([short.body.posts.length, short.body.has_more], [1, false])
  const past = await request(app).get(`/api/forum/threads/${th.id}`).query({ before: oldest.first.id })
  assert.deepEqual([past.body.posts, past.body.has_more], [[], false])
  const bad = await request(app).get(`/api/forum/threads/${th.id}`).query({ before: 'abc' })
  assert.deepEqual([bad.status, bad.body.code], [400, 'invalid_id'])
})

test('posting needs auth and non-empty content; files are attached', async () => {
  const u = await registerUser()
  const th = await newThread(u)
  assert.equal(
    (await request(app).post(`/api/forum/threads/${th.id}/posts`).send({ content: 'x' })).status,
    401
  )
  assert.equal(
    (
      await request(app)
        .post(`/api/forum/threads/${th.id}/posts`)
        .set('Authorization', u.auth)
        .send({ content: '   ' })
    ).status,
    400
  )

  const withFile = await request(app)
    .post(`/api/forum/threads/${th.id}/posts`)
    .set('Authorization', u.auth)
    .field('content', 'See attachment')
    .attach('files', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
  assert.equal(withFile.status, 201)
  const got = await request(app).get(`/api/forum/threads/${th.id}`)
  assert.equal(got.body.posts[0].files.length, 1)
  assert.equal(got.body.posts[0].files[0].file_name, 'notes.txt')
  assert.equal(got.body.thread.posts_count, 1)

  const badFile = await request(app)
    .post(`/api/forum/threads/${th.id}/posts`)
    .set('Authorization', u.auth)
    .field('content', 'bad')
    .attach('files', Buffer.from('MZ'), {
      filename: 'run.exe',
      contentType: 'application/x-msdownload',
    })
  assert.equal(badFile.status, 400)
})

test('a link to an attached file opens it, whatever the name', async () => {
  const u = await registerUser()
  const th = await newThread(u)
  await request(app)
    .post(`/api/forum/threads/${th.id}/posts`)
    .set('Authorization', u.auth)
    .field('content', 'Files')
    .attach('files', Buffer.from('%PDF 1'), { filename: 'C# basics.pdf', contentType: 'application/pdf' })
    .attach('files', Buffer.from('%PDF 2'), { filename: '100% result.pdf', contentType: 'application/pdf' })
  const { files } = (await request(app).get(`/api/forum/threads/${th.id}`)).body.posts[0]
  assert.deepEqual(files.map((f) => f.file_name).sort(), ['100% result.pdf', 'C# basics.pdf'])
  for (const f of files) {
    assert.match(f.file_url, /^\/uploads\/[^/#?]+$/)
    const res = await request(app).get(f.file_url)
    assert.equal(res.status, 200, f.file_name)
    assert.equal(res.body.toString(), f.file_name.startsWith('C') ? '%PDF 1' : '%PDF 2')
  }
})

test('thread like toggles', async () => {
  const a = await registerUser()
  const b = await registerUser()
  const th = await newThread(a)
  assert.equal((await request(app).post(`/api/forum/threads/${th.id}/like`)).status, 401)

  const l1 = await request(app)
    .post(`/api/forum/threads/${th.id}/like`)
    .set('Authorization', a.auth)
  assert.deepEqual(l1.body, { likes_count: 1, my_like: true })
  const l2 = await request(app)
    .post(`/api/forum/threads/${th.id}/like`)
    .set('Authorization', b.auth)
  assert.deepEqual(l2.body, { likes_count: 2, my_like: true })
  const l3 = await request(app)
    .post(`/api/forum/threads/${th.id}/like`)
    .set('Authorization', a.auth)
  assert.deepEqual(l3.body, { likes_count: 1, my_like: false })
})

test('post reactions: like/dislike are exclusive, emoji counts, toggling removes', async () => {
  const a = await registerUser()
  const th = await newThread(a)
  const postId = (
    await request(app)
      .post(`/api/forum/threads/${th.id}/posts`)
      .set('Authorization', a.auth)
      .send({ content: 'React to me' })
  ).body.postId
  const react = (body) =>
    request(app).post(`/api/forum/posts/${postId}/react`).set('Authorization', a.auth).send(body)

  assert.equal(
    (await request(app).post(`/api/forum/posts/${postId}/react`).send({ type: 'like' })).status,
    401
  )
  assert.equal((await react({ type: 'laugh' })).status, 400)

  const like = await react({ type: 'like' })
  assert.equal(like.status, 200)
  assert.equal(like.body.reactions.likes, 1)
  assert.deepEqual(like.body.reactions.my, [{ type: 'like', emoji: null }])

  const dislike = await react({ type: 'dislike' })
  assert.equal(dislike.body.reactions.likes, 0)
  assert.equal(dislike.body.reactions.dislikes, 1)

  const emoji = await react({ type: 'emoji', emoji: '🎉' })
  assert.deepEqual(emoji.body.reactions.emojis, { '🎉': 1 })

  const off = await react({ type: 'emoji', emoji: '🎉' })
  assert.deepEqual(off.body.reactions.emojis, {})
})

test('two simultaneous thread like toggles behave like two clicks in a row', async () => {
  const a = await registerUser()
  const th = await newThread(a)
  const args = { thread_id: th.id, user_id: a.user.id }

  await Promise.all([toggleThreadLike(args), toggleThreadLike(args)])
  assert.equal(await countThreadLikes(th.id), 0)

  await Promise.all([toggleThreadLike(args), toggleThreadLike(args), toggleThreadLike(args)])
  assert.equal(await countThreadLikes(th.id), 1)
})

test('simultaneous post reaction toggles never duplicate a reaction', async () => {
  const a = await registerUser()
  const th = await newThread(a)
  const postId = (
    await request(app)
      .post(`/api/forum/threads/${th.id}/posts`)
      .set('Authorization', a.auth)
      .send({ content: 'React twice' })
  ).body.postId
  const toggle = (type) => toggleForumReaction({ post_id: postId, user_id: a.user.id, type })
  const mine = async () => (await listForumReactionsByPostIds([postId])).map((r) => r.type)

  await Promise.all([toggle('like'), toggle('like')])
  assert.deepEqual(await mine(), [])

  await Promise.all([toggle('like'), toggle('dislike')])
  assert.deepEqual(await mine(), ['dislike'])
})
