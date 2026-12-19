// Runtime configuration helpers (pure functions so they can be tested without booting the app)

const DEV_JWT_SECRET = 'dev-secret'
let warnedAboutDevSecret = false

// JWT secret: required in production, falls back to a well-known value (with a one-time warning) elsewhere
export function resolveJwtSecret(env = process.env, warn = console.warn) {
  const secret = env.JWT_SECRET
  if (secret) return secret
  if (env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is not set. Refusing to start in production without it: set JWT_SECRET to a long random string.'
    )
  }
  if (!warnedAboutDevSecret) {
    warnedAboutDevSecret = true
    warn(
      '[security] JWT_SECRET is not set; using an insecure development secret. Set JWT_SECRET in server/.env.'
    )
  }
  return DEV_JWT_SECRET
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
