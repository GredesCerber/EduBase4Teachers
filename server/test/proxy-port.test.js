// The Vite proxy must reach the API on the port the API is configured to use.
import { test } from 'node:test'
import assert from 'node:assert/strict'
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
