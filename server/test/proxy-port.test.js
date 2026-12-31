// The Vite proxy must reach the API on the port the API is configured to use.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveConfig } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const configFile = path.join(root, 'vite.config.ts')

test('the dev and preview proxies follow PORT', async (t) => {
  const before = process.env.PORT
  t.after(() => {
    if (before === undefined) delete process.env.PORT
    else process.env.PORT = before
  })
  process.env.PORT = '4567'
  const config = await resolveConfig({ root, configFile, logLevel: 'silent' }, 'serve')
  for (const { proxy } of [config.server, config.preview]) {
    assert.equal(proxy['/api'].target, 'http://127.0.0.1:4567')
    assert.equal(proxy['/uploads'].target, 'http://127.0.0.1:4567')
  }
})

test('PORT comes from server/.env when the shell has none, and nothing else does', async (t) => {
  // A copy of the config next to a made-up server/.env; the real one is never read here
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-proxy-'))
  const { PORT, VITE_USER_NODE_ENV } = process.env
  t.after(() => {
    fs.rmSync(copy, { recursive: true, force: true })
    for (const [k, v] of Object.entries({ PORT, VITE_USER_NODE_ENV })) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  })
  delete process.env.PORT
  delete process.env.VITE_USER_NODE_ENV
  fs.mkdirSync(path.join(copy, 'server'))
  // Vite resolves the packages the config imports from here
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(copy, 'node_modules'), 'junction')
  fs.copyFileSync(configFile, path.join(copy, 'vite.config.ts'))
  fs.writeFileSync(path.join(copy, 'package.json'), '{"type":"module"}')
  const target = async () =>
    (await resolveConfig({ root: copy, configFile: path.join(copy, 'vite.config.ts'), logLevel: 'silent' }, 'serve')).server.proxy['/api'].target

  assert.equal(await target(), 'http://127.0.0.1:4000')
  fs.writeFileSync(path.join(copy, 'server', '.env'), 'PORT=4999\nNODE_ENV=development\n')
  assert.equal(await target(), 'http://127.0.0.1:4999')
  // It would turn `npm run build` into a development build
  assert.equal(process.env.VITE_USER_NODE_ENV, undefined)
})
