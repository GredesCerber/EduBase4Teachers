import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
