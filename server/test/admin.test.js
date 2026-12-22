// Admin rights are given only by an explicit action on the server, never by owning an e-mail address.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import request from 'supertest'
import sqlite3 from 'sqlite3'
import { app, registerUser, cleanupUploads, ADMIN_EMAIL } from './helpers.js'

after(cleanupUploads)

const serverDir = fileURLToPath(new URL('..', import.meta.url))
const me = (user) => request(app).get('/api/auth/me').set('Authorization', user.auth)

test('an address listed in ADMIN_EMAILS gives no rights to whoever registers or takes it', async () => {
  const registered = await registerUser({ email: ADMIN_EMAIL })
  assert.equal(registered.user.is_admin, false)
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: ADMIN_EMAIL, password: registered.password })
  assert.equal(login.body.user.is_admin, false)
  assert.ok(!(await me(registered)).body.user.is_admin)

  const other = await registerUser()
  const changed = await request(app)
    .put('/api/auth/profile')
    .set('Authorization', other.auth)
    .send({ name: 'Other', email: 'second-admin@example.com' })
  assert.equal(changed.status, 200)
  assert.ok(!(await me(other)).body.user.is_admin)
})

// The tests below use a database file, the way the command and the server share one
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-admin-'))
const dbFile = path.join(dir, 'test.db')
after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: serverDir,
      env: { ...process.env, DB_PATH: dbFile, ADMIN_EMAILS: 'listed@example.com' },
    })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('close', (code) => resolve({ code, output }))
  })
}
const admin = (...args) => run(['admin.js', ...args])

function sql(method, query, params = []) {
  return new Promise((resolve, reject) => {
    const file = new sqlite3.Database(dbFile)
    file[method](query, params, (err, rows) => file.close(() => (err ? reject(err) : resolve(rows))))
  })
}
const addUser = (email, isAdmin) =>
  sql('run', "INSERT INTO users (email, name, is_admin, password_hash, created_at) VALUES (?, 'Test', ?, 'x', '2026-01-01')", [email, isAdmin])
const admins = async () =>
  (await sql('all', 'SELECT email FROM users WHERE is_admin = 1 ORDER BY email')).map((u) => u.email)

test('a server start keeps existing admins and promotes nobody', async () => {
  const missing = await admin('list')
  assert.equal(missing.code, 1)
  assert.ok(!fs.existsSync(dbFile), 'the command must not create an empty database')

  const startServer = () => run(['--input-type=module', '-e', "const { ready } = await import('./app.js'); await ready; process.exit(0)"])
  await startServer() // creates the schema
  await addUser('old-admin@example.com', 1)
  await addUser('listed@example.com', 0)
  const start = await startServer()
  assert.equal(start.code, 0, start.output)
  assert.match(start.output, /ADMIN_EMAILS/)
  assert.deepEqual(await admins(), ['old-admin@example.com'])
})

test('the admin command lists, grants and revokes, and changes nothing without --yes', async () => {
  const preview = await admin('grant', 'Listed@Example.com')
  assert.equal(preview.code, 1)
  assert.match(preview.output, /listed@example\.com/)
  assert.match(preview.output, /--yes/)
  assert.deepEqual(await admins(), ['old-admin@example.com'])

  assert.equal((await admin('grant', 'Listed@Example.com', '--yes')).code, 0)
  assert.deepEqual(await admins(), ['listed@example.com', 'old-admin@example.com'])
  assert.match((await admin('list')).output, /listed@example\.com/)

  assert.equal((await admin('revoke', 'listed@example.com', '--yes')).code, 0)
  assert.deepEqual(await admins(), ['old-admin@example.com'])

  const unknown = await admin('grant', 'nobody@example.com', '--yes')
  assert.equal(unknown.code, 1)
  assert.match(unknown.output, /No account/)
  assert.equal((await admin('promote')).code, 1)
})
