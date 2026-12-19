import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveJwtSecret, resolveCorsOrigins, corsOriginCheck } from '../config.js'

test('JWT secret: used as given', () => {
  assert.equal(resolveJwtSecret({ JWT_SECRET: 'abc', NODE_ENV: 'production' }), 'abc')
})

test('JWT secret: production without a secret refuses to start', () => {
  assert.throws(() => resolveJwtSecret({ NODE_ENV: 'production' }), /JWT_SECRET is not set/)
  assert.throws(
    () => resolveJwtSecret({ NODE_ENV: 'production', JWT_SECRET: '' }),
    /JWT_SECRET is not set/
  )
})

test('JWT secret: development falls back and warns only once', () => {
  const warnings = []
  const warn = (m) => warnings.push(m)
  const a = resolveJwtSecret({ NODE_ENV: 'development' }, warn)
  const b = resolveJwtSecret({}, warn)
  assert.equal(a, 'dev-secret')
  assert.equal(b, 'dev-secret')
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /JWT_SECRET/)
})

test('CORS origins: env list wins, trailing slashes and spaces are ignored', () => {
  assert.deepEqual(
    resolveCorsOrigins({
      CORS_ORIGINS: ' https://a.example/ , https://b.example ',
      NODE_ENV: 'production',
    }),
    ['https://a.example', 'https://b.example']
  )
})

test('CORS origins: dev defaults, none in production', () => {
  assert.deepEqual(resolveCorsOrigins({}), ['http://localhost:5173', 'http://127.0.0.1:5173'])
  assert.deepEqual(resolveCorsOrigins({ NODE_ENV: 'production' }), [])
})

test('CORS check: allows listed origins and requests without Origin', () => {
  const check = corsOriginCheck(['https://a.example'])
  const run = (origin) => new Promise((resolve) => check(origin, (_e, ok) => resolve(ok)))
  return Promise.all([run('https://a.example'), run(undefined), run('https://evil.example')]).then(
    ([listed, none, other]) => {
      assert.equal(listed, true)
      assert.equal(none, true)
      assert.equal(other, false)
    }
  )
})
