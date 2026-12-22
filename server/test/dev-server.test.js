// The Vite dev server must stay on this machine and must not hand out server files or databases.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import request from 'supertest'
import { createServer, resolveConfig } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const configFile = path.join(root, 'vite.config.ts')
const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-vite-'))
const name = `dev-server-test-${process.pid}`
// Made-up files in git-ignored places
const fakes = [`server/uploads/${name}.txt`, `server/uploads/${name}.db`, `.cache/${name}.db`, `.cache/${name}.db-wal`]
let vite

before(async () => {
  for (const file of fakes) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), 'made-up content')
  }
  vite = await createServer({
    root,
    configFile,
    cacheDir,
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  })
})

after(async () => {
  await vite?.close()
  for (const file of fakes) fs.rmSync(path.join(root, file), { force: true })
  fs.rmSync(cacheDir, { recursive: true, force: true })
})

const status = async (url, host = 'localhost') =>
  (await request(vite.middlewares).get(url).set('Host', host).buffer(true)).status

test('dev server: the app and shared data are served', async () => {
  assert.equal(await status('/src/main.tsx'), 200)
  assert.equal(await status('/shared/catalog.json?import'), 200)
})

test('dev server: server files and databases are not served', async () => {
  const absolute = root.replaceAll('\\', '/').replace(/^\/?/, '/')
  const urls = [
    '/server/app.js',
    '/server/package.json',
    // The same file only where the file system ignores case
    ...(fs.existsSync(path.join(root, 'SERVER', 'package.json')) ? ['/SERVER/package.json'] : []),
    '/node_modules/edubase4teachers-server/package.json',
    `/@fs${absolute}server/package.json`,
    '/server/package.json?raw',
    '/server/package.json?import&url',
    ...fakes.map((file) => `/${file}`),
    ...fakes.map((file) => `/${file}?raw`),
  ]
  for (const url of urls) assert.equal(await status(url), 403, url)
})

test('dev server: requests for a foreign host name are refused', async () => {
  assert.equal(await status('/src/main.tsx', 'elsewhere.example'), 403)
})

test('dev and preview servers listen on localhost, and the default deny rules are kept', async () => {
  const ours = await resolveConfig({ root, configFile, logLevel: 'silent' }, 'serve')
  const defaults = await resolveConfig({ root, configFile: false, logLevel: 'silent' }, 'serve')
  for (const options of [ours.server, ours.preview]) {
    assert.ok([undefined, false, 'localhost', '127.0.0.1'].includes(options.host), String(options.host))
    assert.notEqual(options.allowedHosts, true)
  }
  for (const rule of defaults.server.fs.deny) assert.ok(ours.server.fs.deny.includes(rule), rule)
})
