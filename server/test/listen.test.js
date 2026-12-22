import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = fileURLToPath(new URL('..', import.meta.url))

test('a busy port is reported as a failure, not as success', async () => {
  const blocker = net.createServer()
  await new Promise((resolve) => blocker.listen(0, resolve))
  const uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-listen-'))

  const child = spawn(process.execPath, ['index.js'], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret',
      DB_PATH: ':memory:',
      UPLOADS_DIR: uploads,
      PORT: String(blocker.address().port),
    },
    timeout: 20_000,
  })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => (stdout += chunk))
  child.stderr.on('data', (chunk) => (stderr += chunk))
  const code = await new Promise((resolve) => child.on('close', resolve))

  blocker.close()
  fs.rmSync(uploads, { recursive: true, force: true })

  assert.doesNotMatch(stdout, /listening/i)
  assert.match(stderr, /EADDRINUSE/)
  assert.equal(code, 1)
})
