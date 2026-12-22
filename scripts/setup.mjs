import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const root = path.join(__dirname, '..')

function ensureFile(from, to, edit = (text) => text) {
  try {
    if (!fs.existsSync(to) && fs.existsSync(from)) {
      fs.writeFileSync(to, edit(fs.readFileSync(from, 'utf8')))
      console.log(`[setup] Created ${path.relative(root, to)} from example`)
    }
  } catch (e) {
    console.warn(`[setup] Failed to create ${to}:`, e?.message)
  }
}

// Every copy of the project signs its tokens with its own secret, not with the one from the example
function withRandomSecret(text) {
  const line = `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`
  const pattern = /^[ \t]*(export[ \t]+)?JWT_SECRET[ \t]*=.*$/gm
  return pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`
}

function ensureDir(dir) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
      console.log(`[setup] Created directory ${path.relative(root, dir)}`)
    }
  } catch (e) {
    console.warn(`[setup] Failed to create directory ${dir}:`, e?.message)
  }
}

// Create frontend .env from example if missing
ensureFile(path.join(root, '.env.example'), path.join(root, '.env'))

// Create backend .env from example if missing
ensureFile(path.join(root, 'server', '.env.example'), path.join(root, 'server', '.env'), withRandomSecret)

// Ensure uploads directory exists
ensureDir(path.join(root, 'server', 'uploads'))

console.log('[setup] Done')
