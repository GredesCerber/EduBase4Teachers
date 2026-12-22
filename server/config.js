// Runtime configuration helpers (testable without booting the app)

import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// Values that appear in templates and tutorials: anyone can guess them, so they count as "not set"
const PLACEHOLDER_SECRET = /^(dev|test|jwt|my|super)?[-_ ]*secret([-_ ]*key)?$|^(change|replace|your|example|placeholder)/i
const EXAMPLE_ENV_FILE = new URL('.env.example', import.meta.url)
let processSecret = null

function exampleSecret(file) {
  try {
    return dotenv.parse(fs.readFileSync(file)).JWT_SECRET?.trim()
  } catch {
    return undefined // the template is not shipped with this copy
  }
}

// JWT secret: a real one is required in production. Elsewhere a random one is made for this process
// (with a one-time warning), so tokens stop working after a restart but nobody can guess it.
export function resolveJwtSecret(env = process.env, warn = console.warn, exampleFile = EXAMPLE_ENV_FILE) {
  const secret = String(env.JWT_SECRET || '').trim()
  if (secret && !PLACEHOLDER_SECRET.test(secret) && secret !== exampleSecret(exampleFile)) return env.JWT_SECRET
  if (env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is not set (or is a placeholder). Refusing to start in production: set JWT_SECRET to a long random string.'
    )
  }
  if (!processSecret) {
    processSecret = crypto.randomBytes(32).toString('hex')
    warn(
      '[security] JWT_SECRET is not set (or is a placeholder); using a random secret until the next restart, ' +
        'so everyone has to sign in again after it. Set a long random JWT_SECRET in server/.env to keep sessions.'
    )
  }
  return processSecret
}

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url))

// SQLite file: DB_PATH (%VAR%, ${VAR} and ~ are expanded, relative to server/), else server/auth.db
export function resolveDbPath(env = process.env) {
  if (!env.DB_PATH) return path.join(SERVER_DIR, 'auth.db')
  // SQLite's in-memory database (used by tests) is not a file path
  if (env.DB_PATH === ':memory:') return env.DB_PATH
  let out = env.DB_PATH.replace(/%([^%]+)%/g, (m, name) => env[name] || m).replace(/\${([^}]+)}/g, (m, name) => env[name] || m)
  if (out.startsWith('~')) out = path.join(os.homedir(), out.slice(1))
  return path.resolve(SERVER_DIR, out)
}

const DEV_CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173']

// CORS allowlist: CORS_ORIGINS (comma separated) wins; otherwise the Vite dev origins outside production
export function resolveCorsOrigins(env = process.env) {
  const fromEnv = String(env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  if (fromEnv.length) return fromEnv
  return env.NODE_ENV === 'production' ? [] : DEV_CORS_ORIGINS
}

// Value for the `origin` option of the cors package. Requests without an Origin header are allowed.
export function corsOriginCheck(allowed) {
  const set = new Set(allowed)
  return (origin, cb) => cb(null, !origin || set.has(origin))
}
