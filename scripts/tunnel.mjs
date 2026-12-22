// Shows the app to someone outside this computer through ngrok (`npm run tunnel`).
// Publishes the production build and the API only. The Vite dev server is never published:
// it hands out project files.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import concurrently from 'concurrently'

const root = fileURLToPath(new URL('..', import.meta.url))
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const WEB = '127.0.0.1:4173'

if (spawnSync('ngrok version', { shell: true, stdio: 'ignore' }).status !== 0) {
  console.error('ngrok is not installed or not on PATH: https://ngrok.com/download')
  process.exit(1)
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
    { name: 'server', command: 'node index.js', cwd: path.join(root, 'server'), env: { NODE_ENV: 'production', PORT: '4000' } },
    { name: 'web', command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort', cwd: root },
    // The rewritten Host header lets the preview server keep refusing unknown host names
    { name: 'ngrok', command: `ngrok http ${WEB} --host-header=rewrite --log=stdout`, cwd: root },
  ],
  { killOthersOn: ['failure', 'success'], prefixColors: ['blue', 'green', 'magenta'] }
)
result.catch(() => {
  process.exitCode = 1
})
