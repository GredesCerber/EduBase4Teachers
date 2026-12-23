// server/.env must reach everything that reads the environment, in the server and in the admin command.
// Runs on a copy of the server code, so the developer's own server/.env is never read or changed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = fileURLToPath(new URL('..', import.meta.url))
// Inside node_modules: ignored by git, and the copy finds the installed packages
const root = path.join(serverDir, 'node_modules', '.cache', `env-test-${process.pid}`)
const copy = path.join(root, 'server')

before(() => {
  fs.mkdirSync(copy, { recursive: true })
  for (const name of fs.readdirSync(serverDir)) {
    if (/\.js$|^package\.json$/.test(name)) fs.copyFileSync(path.join(serverDir, name), path.join(copy, name))
  }
  fs.mkdirSync(path.join(root, 'shared'))
  fs.copyFileSync(path.join(serverDir, '..', 'shared', 'catalog.json'), path.join(root, 'shared', 'catalog.json'))
  fs.writeFileSync(path.join(copy, '.env'), 'DB_PATH=./from-env-file/made-up.db\n')
})
after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }))

function run(args, { cwd = copy, env = {} } = {}) {
  const base = { ...process.env, NODE_ENV: 'development' }
  for (const name of ['DB_PATH', 'UPLOADS_DIR', 'JWT_SECRET', 'NODE_TEST_CONTEXT']) delete base[name]
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, env: { ...base, ...env }, encoding: 'utf8' })
  return { status, output: stdout + stderr }
}
const startServer = (options) =>
  run(['--input-type=module', '-e', "import { pathToFileURL } from 'node:url'; const { ready } = await import(pathToFileURL(process.argv[1])); await ready; process.exit(0)", path.join(copy, 'app.js')], options)
const admin = (options) => run([path.join(copy, 'admin.js'), 'list'], options)

const fromFile = path.join(copy, 'from-env-file', 'made-up.db')
const byDefault = path.join(copy, 'auth.db')

// The working directory must not matter: `node server/index.js` works from the project root too
for (const [name, cwd] of [['server/', copy], ['the project root', root]]) {
  test(`DB_PATH from server/.env is used by the server and the admin command, started in ${name}`, () => {
    fs.rmSync(path.dirname(fromFile), { recursive: true, force: true, maxRetries: 5 })
    const server = startServer({ cwd })
    assert.equal(server.status, 0, server.output)
    assert.ok(fs.existsSync(fromFile), 'the server must open the database named in server/.env')
    assert.ok(!fs.existsSync(byDefault), 'the default database must not be created')

    const list = admin({ cwd })
    assert.equal(list.status, 0, list.output)
    assert.ok(list.output.includes(`Database: ${fromFile}`), list.output)
  })
}

test('DB_PATH from the shell wins over server/.env', () => {
  const env = { DB_PATH: path.join(root, 'from-shell.db') }
  const server = startServer({ env })
  assert.equal(server.status, 0, server.output)
  assert.ok(fs.existsSync(env.DB_PATH))
  assert.ok(admin({ env }).output.includes(`Database: ${env.DB_PATH}`))
})

test('tests do not read server/.env', () => {
  const list = admin({ env: { NODE_ENV: 'test' } })
  assert.ok(!list.output.includes('made-up.db'), list.output)
})

test('a new database is announced while the default one holds data', () => {
  const env = { DB_PATH: path.join(root, 'another.db') }
  const quiet = startServer({ env })
  assert.ok(!quiet.output.includes('is not used'), quiet.output)

  fs.rmSync(env.DB_PATH)
  fs.writeFileSync(byDefault, '')
  const first = startServer({ env })
  assert.equal(first.status, 0, first.output)
  assert.ok(first.output.includes(env.DB_PATH) && first.output.includes(`${byDefault} is not used`), first.output)
  // Only when the new file is created, not at every start
  const second = startServer({ env })
  assert.ok(!second.output.includes('is not used'), second.output)
})
