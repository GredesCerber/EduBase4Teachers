// Runtime configuration helpers (testable without booting the app)

import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// Too short to resist guessing, or typical text from templates and tutorials: counts as "not set"
const MIN_SECRET_LENGTH = 32
const PLACEHOLDER_SECRET = /change[-_ ]?(me|this)|your[-_ ]|replace[-_ ]|example|placeholder|secret[-_ ]?key|(dev|test|jwt)[-_ ]secret/i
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
  const usable =
    secret.length >= MIN_SECRET_LENGTH && !PLACEHOLDER_SECRET.test(secret) && secret !== exampleSecret(exampleFile)
  if (usable) return env.JWT_SECRET
  if (env.NODE_ENV === 'production') {
    throw new Error(
      `JWT_SECRET is not set, is a placeholder or is shorter than ${MIN_SECRET_LENGTH} characters. Refusing to start in production: set it to a long random string.`
    )
  }
  if (!processSecret) {
    processSecret = crypto.randomBytes(32).toString('hex')
    warn(
      '[security] JWT_SECRET is not set, is a placeholder or is too short; using a random secret until the next restart, ' +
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

// Address the API listens on: this computer only, unless API_HOST says otherwise (0.0.0.0 for every network
// interface). Not HOST: some shells set that one to the computer's name.
export function resolveApiHost(env = process.env) {
  return String(env.API_HOST || '').trim() || '127.0.0.1'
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
