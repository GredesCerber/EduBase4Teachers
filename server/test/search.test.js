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
      assert.deepEqual(res.body.materials.map((m) => m.title), [title], q)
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
