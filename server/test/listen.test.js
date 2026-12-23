import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = fileURLToPath(new URL('..', import.meta.url))

const uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-listen-'))
after(() => fs.rmSync(uploads, { recursive: true, force: true }))

function spawnServer(env) {
  const child = spawn(process.execPath, ['index.js'], {
    cwd: serverDir,
    env: { ...process.env, NODE_ENV: 'test', JWT_SECRET: 'test-secret', DB_PATH: ':memory:', UPLOADS_DIR: uploads, API_HOST: '', ...env },
    timeout: 20_000,
  })
  const run = { child, stdout: '', stderr: '' }
  child.stdout.on('data', (chunk) => (run.stdout += chunk))
  child.stderr.on('data', (chunk) => (run.stderr += chunk))
  run.closed = new Promise((resolve) => child.on('close', resolve))
  return run
}

async function freePort() {
  const probe = net.createServer()
  await new Promise((resolve) => probe.listen(0, resolve))
  const { port } = probe.address()
  await new Promise((resolve) => probe.close(resolve))
  return port
}

// Starts the server, runs the check and stops the server
async function withServer(env, check) {
  const port = await freePort()
  const run = spawnServer({ ...env, PORT: String(port) })
  try {
    await new Promise((resolve, reject) => {
      run.child.stdout.on('data', () => /listening/i.test(run.stdout) && resolve())
      run.closed.then((code) => reject(new Error(`the server stopped (${code}): ${run.stderr}`)))
    })
    await check(port, run)
  } finally {
    run.child.kill()
    await run.closed
  }
}

const connects = (host, port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 3000 })
    const done = (ok) => {
      socket.destroy()
      resolve(ok)
    }
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
    socket.once('timeout', () => done(false))
  })

// Addresses under which other computers see this one
const networkAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => !a.internal && a.family === 'IPv4')
  .map((a) => a.address)

test('the API is reachable only from this computer by default', async () => {
  await withServer({}, async (port, run) => {
    assert.ok(await connects('127.0.0.1', port))
    // The Vite proxy, the seed script and older .env files use this name
    assert.equal((await fetch(`http://localhost:${port}/api/health`)).status, 200)
    for (const address of networkAddresses) assert.equal(await connects(address, port), false, 'reachable from the network')
    assert.match(run.stdout, new RegExp(`http://127\\.0\\.0\\.1:${port}\\b`))
  })
})

test('API_HOST opens the API to the network', async () => {
  await withServer({ API_HOST: '0.0.0.0' }, async (port, run) => {
    for (const address of ['127.0.0.1', ...networkAddresses]) assert.ok(await connects(address, port), 'not reachable')
    assert.match(run.stdout, new RegExp(`http://0\\.0\\.0\\.0:${port}\\b`))
  })
})

test('a busy port is reported as a failure, not as success', async () => {
  // The address the API uses: Windows lets it share a port with a listener on all addresses
  const blocker = net.createServer()
  await new Promise((resolve) => blocker.listen(0, '127.0.0.1', resolve))
  const run = spawnServer({ PORT: String(blocker.address().port) })
  const code = await run.closed
  blocker.close()

  assert.doesNotMatch(run.stdout, /listening/i)
  assert.match(run.stderr, /EADDRINUSE/)
  assert.equal(code, 1)
})
