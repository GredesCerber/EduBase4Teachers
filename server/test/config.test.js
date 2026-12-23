import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolveJwtSecret, resolveApiHost, resolveCorsOrigins, corsOriginCheck } from '../config.js'

const configUrl = new URL('../config.js', import.meta.url).href

const REAL = 'f3b1c0d2a4958677f3b1c0d2a4958677'

test('JWT secret: a real one is used as given', () => {
  assert.equal(resolveJwtSecret({ JWT_SECRET: REAL, NODE_ENV: 'production' }), REAL)
  assert.equal(resolveJwtSecret({ JWT_SECRET: REAL }), REAL)
})

test('JWT secret: production without a usable secret refuses to start', () => {
  for (const JWT_SECRET of [undefined, '', '  ', 'dev-secret', 'secret123', 'change-me', 'please-change-me-before-you-deploy-this', 'your-secret-key-your-secret-key-1', 'my-super-secret-key-my-super-secret']) {
    assert.throws(
      () => resolveJwtSecret({ NODE_ENV: 'production', JWT_SECRET }),
      /JWT_SECRET is not set/,
      String(JWT_SECRET)
    )
  }
})

test('JWT secret: elsewhere a random one is made for this process, with one warning', () => {
  const warnings = []
  const warn = (m) => warnings.push(m)
  const a = resolveJwtSecret({ NODE_ENV: 'development' }, warn)
  const b = resolveJwtSecret({ JWT_SECRET: 'dev-secret' }, warn)
  assert.ok(a.length >= 32)
  assert.equal(b, a)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /JWT_SECRET/)

  const run = () =>
    execFileSync(process.execPath, ['--input-type=module', '-e', `import { resolveJwtSecret } from ${JSON.stringify(configUrl)}; console.log(resolveJwtSecret({}, () => {}))`], { encoding: 'utf8' })
  assert.notEqual(run(), run())
})

test('JWT secret: the value from the example file counts as not set', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-config-'))
  const example = path.join(dir, 'example')
  fs.writeFileSync(example, 'PORT=4000\nJWT_SECRET="some long value that everybody can read"\n')
  const env = { NODE_ENV: 'production', JWT_SECRET: 'some long value that everybody can read' }
  assert.throws(() => resolveJwtSecret(env, () => {}, example), /JWT_SECRET is not set/)
  assert.equal(resolveJwtSecret({ ...env, JWT_SECRET: REAL }, () => {}, example), REAL)
  assert.equal(resolveJwtSecret({ ...env, JWT_SECRET: REAL }, () => {}, path.join(dir, 'missing')), REAL)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('API address: this computer only, unless API_HOST is set', () => {
  assert.equal(resolveApiHost({}), '127.0.0.1')
  assert.equal(resolveApiHost({ API_HOST: '  ' }), '127.0.0.1')
  assert.equal(resolveApiHost({ HOST: 'my-computer' }), '127.0.0.1')
  assert.equal(resolveApiHost({ API_HOST: '0.0.0.0' }), '0.0.0.0')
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
