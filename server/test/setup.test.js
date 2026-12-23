import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv, resolveConfig } from 'vite'
import { resolveApiHost } from '../config.js'

const script = fileURLToPath(new URL('../../scripts/setup.mjs', import.meta.url))

test('first setup writes its own JWT secret and leaves an existing server/.env alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-setup-'))
  fs.mkdirSync(path.join(dir, 'scripts'))
  fs.mkdirSync(path.join(dir, 'server'))
  fs.copyFileSync(script, path.join(dir, 'scripts', 'setup.mjs'))
  const example = path.join(dir, 'server', '.env.example')
  const target = path.join(dir, 'server', '.env')
  const setup = () => {
    execFileSync(process.execPath, [path.join(dir, 'scripts', 'setup.mjs')])
    return fs.readFileSync(target, 'utf8')
  }

  fs.writeFileSync(example, 'PORT=4000\r\nJWT_SECRET=placeholder\r\nOTHER=1\r\n')
  const first = setup()
  assert.match(first, /^PORT=4000\r?\nJWT_SECRET=[0-9a-f]{64}\r?\nOTHER=1/)
  assert.equal(setup(), first)

  fs.rmSync(target)
  fs.writeFileSync(example, '# JWT_SECRET is made by setup\nPORT=4000\n')
  const second = setup()
  assert.match(second, /^PORT=4000\nJWT_SECRET=[0-9a-f]{64}\n$/m)
  assert.notEqual(second.match(/^JWT_SECRET=(.*)$/m)[1], first.match(/JWT_SECRET=([0-9a-f]+)/)[1])
  fs.rmSync(dir, { recursive: true, force: true })
})

test('a fresh .env keeps the client on the address of the page; an existing .env is not changed', async () => {
  const project = fileURLToPath(new URL('../..', import.meta.url))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-setup-'))
  fs.mkdirSync(path.join(dir, 'scripts'))
  fs.copyFileSync(script, path.join(dir, 'scripts', 'setup.mjs'))
  fs.copyFileSync(path.join(project, '.env.example'), path.join(dir, '.env.example'))
  const setup = () => execFileSync(process.execPath, [path.join(dir, 'scripts', 'setup.mjs')])
  const target = path.join(dir, '.env')

  setup()
  assert.ok(fs.existsSync(target))
  // The client falls back to /api (src/api/axios.ts); a full address would need CORS in `npm run preview`
  const { VITE_API_BASE_URL = '/api' } = loadEnv('production', dir)
  assert.equal(VITE_API_BASE_URL, '/api')

  const own = 'VITE_API_BASE_URL=http://localhost:4000/api\n'
  fs.writeFileSync(target, own)
  setup()
  assert.equal(fs.readFileSync(target, 'utf8'), own)
  fs.rmSync(dir, { recursive: true, force: true })

  // Both `npm run dev` and `npm run preview` pass these paths on to the API
  const config = await resolveConfig({ root: project, configFile: path.join(project, 'vite.config.ts'), logLevel: 'silent' }, 'serve')
  for (const { proxy } of [config.server, config.preview]) {
    assert.deepEqual(Object.keys(proxy), ['/api', '/uploads'])
    // The address the API listens on, not `localhost`: that may mean ::1 first, where nothing answers
    for (const { target } of Object.values(proxy)) assert.equal(new URL(target).hostname, resolveApiHost({}))
  }
})
