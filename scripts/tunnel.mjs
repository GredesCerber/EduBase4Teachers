// Shows the app to someone outside this computer through ngrok (`npm run tunnel`).
// Publishes the production build and the API only. The Vite dev server is never published:
// it hands out project files.
import { spawn, spawnSync } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import concurrently from 'concurrently'

const root = fileURLToPath(new URL('..', import.meta.url))
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const API_PORT = 4000
const WEB_PORT = 4173
const WEB = `127.0.0.1:${WEB_PORT}`

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const portBusy = (port) =>
  Promise.all(
    ['127.0.0.1', '::1'].map(
      (host) =>
        new Promise((resolve) => {
          const socket = net.connect({ port, host })
          socket.once('connect', () => resolve(socket.destroy() && true))
          socket.once('error', () => resolve(false))
        })
    )
  ).then((busy) => busy.some(Boolean))

// The last step, run as its own process: opens the tunnel only after the new API has answered
async function openTunnel() {
  for (let i = 0; i < 60; i++) {
    const ready = await fetch(`http://${WEB}/api/health`).then((res) => res.ok, () => false)
    if (ready) {
      // The rewritten Host header lets the preview server keep refusing unknown host names
      const ngrok = spawn(`ngrok http ${WEB} --host-header=rewrite --log=stdout`, { shell: true, stdio: 'inherit' })
      ngrok.on('exit', (code) => process.exit(code ?? 1))
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  fail('The API did not start; nothing was published.')
}

async function main() {
  if (spawnSync('ngrok version', { shell: true, stdio: 'ignore' }).status !== 0) {
    fail('ngrok is not installed or not on PATH: https://ngrok.com/download')
  }
  // Another process on these ports (for example `npm run dev:all`) would be published instead
  for (const port of [API_PORT, WEB_PORT]) {
    if (await portBusy(port)) fail(`Port ${port} is in use. Stop the running server first.`)
  }

  // The page and the API share one address, whatever .env says for local work
  const build = spawnSync(process.execPath, [vite, 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, VITE_API_BASE_URL: '/api' },
  })
  if (build.status !== 0) process.exit(build.status ?? 1)

  const { result } = concurrently(
    [
      // production: the server refuses to start without a real JWT_SECRET. cwd: it reads server/.env
      { name: 'server', command: 'node index.js', cwd: path.join(root, 'server'), env: { NODE_ENV: 'production', PORT: String(API_PORT), API_HOST: '127.0.0.1' } },
      { name: 'web', command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`, cwd: root, env: { PORT: String(API_PORT) } },
      { name: 'ngrok', command: 'node scripts/tunnel.mjs --open', cwd: root },
    ],
    { killOthersOn: ['failure', 'success'], prefixColors: ['blue', 'green', 'magenta'] }
  )
  result.catch(() => {
    process.exitCode = 1
  })
}

await (process.argv.includes('--open') ? openTunnel() : main())
