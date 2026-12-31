import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { app, db, registerUser, createMaterial, cleanupUploads } from './helpers.js'

const { initDb } = await import('../db.js')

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

test('a title with signs and unusual letters is found the way it is written, and without the signs', async () => {
  const u = await registerUser()
  const cases = [
    ['Практическая работа №5', 'работа №5', 'работа 5', 'работа № 5'],
    ['Площадь в м² и см²', 'площадь м²', 'м²', 'площадь'],
    ['Дроби: ½ и 1¼ яблока', '½', '1¼ яблока', 'дроби'],
    ['Ｐａｉｎｔ для начинающих', 'Ｐａｉｎｔ', 'начинающих'],
    ['Базы Access', 'Ａｃｃｅｓｓ', 'access'],
    ['Мой ёжик', 'мои\u0306 е\u0308жик', 'ёжик'],
    ['Зимнии\u0306 урок', 'зимнии\u0306'],
    ['Летний урок №7', 'летнии\u0306 урок №7'],
    ['Диктант, №8-й вариант', '№8-и\u0306 вариант'],
    ['Қазақ әліпбиі: өңір, үй, һәм №9', 'қазақ әліпбиі', 'өңір үй һәм №9'],
  ]
  for (const [title] of cases) await createMaterial(u, { title })
  for (const [title, ...queries] of cases) {
    for (const q of [title, ...queries]) {
      const res = await request(app).get('/api/materials').query({ q })
      assert.equal(res.status, 200, q)
      assert.deepEqual(res.body.materials.map((m) => m.title), [title.normalize('NFC')], q)
    }
  }
})

test('every word of the query is required, whatever sign stands beside it', async () => {
  const u = await registerUser()
  const title = 'Контрольная №31 на 40 м²'
  await createMaterial(u, { title })
  await createMaterial(u, { title: 'Контрольная №32' })
  const find = async (q) => (await request(app).get('/api/materials').query({ q })).body.materials.map((m) => m.title)
  assert.deepEqual(await find('контрольная №31'), [title])
  assert.deepEqual(await find('№31 AND м²'), []) // "AND" is a word here
  assert.deepEqual(await find('м² №31 40'), [title])
  assert.deepEqual(await find('контрольная №33'), [])
})

// "й" typed as "и" and a breve, the way macOS pastes it
const decomposed = (text) => text.normalize('NFD')
const search = async (list, q) => {
  const res = await request(app).get(`/api/${list}`).query({ q })
  assert.equal(res.status, 200, q)
  return (res.body.materials ?? res.body.threads).map((x) => x.id)
}

test('a new or edited text with decomposed letters is found by a query typed as usual', async () => {
  const u = await registerUser()
  const created = (await createMaterial(u, { title: decomposed('Осенний листопад'), description: decomposed('Ёлочный хоровод') })).body.material
  assert.equal(created.title, 'Осенний листопад')
  for (const q of ['осенний', 'ёлочный', decomposed('осенний')]) assert.deepEqual(await search('materials', q), [created.id], q)

  const edit = { title: decomposed('Весенний ручей'), description: decomposed('Йод и вода') }
  const res = await request(app).put(`/api/materials/${created.id}`).set('Authorization', u.auth).send(edit)
  assert.equal(res.status, 200)
  for (const q of ['весенний ручей', 'йод']) assert.deepEqual(await search('materials', q), [created.id], q)

  const thread = await request(app).post('/api/forum/threads').set('Authorization', u.auth).send({ title: decomposed('Чужой опыт') })
  for (const q of ['чужой', decomposed('чужой')]) assert.deepEqual(await search('forum/threads', q), [thread.body.thread.id], q)
})

test('texts stored with decomposed letters by earlier versions are found after a start', async () => {
  const u = await registerUser()
  const run = (sql, params) => new Promise((resolve, reject) => db.run(sql, params, (e) => (e ? reject(e) : resolve())))
  const m = (await createMaterial(u)).body.material
  const th = (await request(app).post('/api/forum/threads').set('Authorization', u.auth).send({ title: 'Old' })).body.thread
  await run('UPDATE materials SET title = ?, description = ? WHERE id = ?', [decomposed('Старинный герой'), decomposed('Крайний север'), m.id])
  await run('UPDATE forum_threads SET title = ?, title_lower = ? WHERE id = ?', [decomposed('Крайний случай'), decomposed('крайний случай'), th.id])
  await initDb()
  for (const q of ['старинный', 'крайний']) assert.deepEqual(await search('materials', q), [m.id], q)
  assert.deepEqual(await search('forum/threads', 'крайний'), [th.id])
  assert.deepEqual(await search('materials', 'Fractions'), [])
})

test('materials stored before the search index existed are found after a start', async () => {
  const u = await registerUser()
  const run = (sql, params = []) => new Promise((resolve, reject) => db.run(sql, params, (e) => (e ? reject(e) : resolve())))
  const m = (await createMaterial(u)).body.material
  const old = (await createMaterial(u, { title: 'Старый апрельский урок' })).body.material
  for (const t of ['materials_ai', 'materials_ad', 'materials_au']) await run(`DROP TRIGGER ${t}`)
  await run('DROP TABLE materials_fts')
  await run('UPDATE materials SET title = ? WHERE id = ?', [decomposed('Давний майский урок'), m.id])
  // The first start made the index without these two, and a newer one was added since
  await run(`CREATE VIRTUAL TABLE materials_fts USING fts5(title, description, content='materials', content_rowid='id', tokenize='unicode61')`)
  const newer = (await createMaterial(u, { title: 'Новый июньский урок' })).body.material
  await run('INSERT INTO materials_fts(rowid, title, description) SELECT id, title, description FROM materials WHERE id = ?', [newer.id])
  await initDb()
  assert.deepEqual(await search('materials', 'майский'), [m.id])
  assert.deepEqual(await search('materials', 'апрельский'), [old.id])
  assert.deepEqual(await search('materials', 'июньский'), [newer.id])
  assert.equal((await request(app).delete(`/api/materials/${m.id}`).set('Authorization', u.auth)).status, 200)
})

test('the forum search takes % and _ as they are typed', async () => {
  const u = await registerUser()
  const ids = {}
  for (const title of ['Результат 100% класса', 'Результат 1000 учеников', 'файл_урока', 'файл-урока', 'путь C:\\Уроки']) {
    ids[title] = (await request(app).post('/api/forum/threads').set('Authorization', u.auth).send({ title })).body.thread.id
  }
  assert.deepEqual(await search('forum/threads', '100%'), [ids['Результат 100% класса']])
  assert.deepEqual(await search('forum/threads', '%'), [ids['Результат 100% класса']])
  assert.deepEqual(await search('forum/threads', 'файл_'), [ids['файл_урока']])
  assert.deepEqual(await search('forum/threads', 'c:\\у'), [ids['путь C:\\Уроки']])
})
