// Test environment: set before the app is imported (JWT secret, DB and uploads are read at import time).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import request from 'supertest'

export const ADMIN_EMAIL = 'admin@example.com'
// Long enough to be accepted as a real one
export const TEST_JWT_SECRET = '5e1f0c9a7b3d4826915e1f0c9a7b3d48'
export const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-test-uploads-'))

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = TEST_JWT_SECRET
process.env.DB_PATH = ':memory:'
process.env.UPLOADS_DIR = uploadsDir
// Must not grant anything; admin.test.js checks it
process.env.ADMIN_EMAILS = `${ADMIN_EMAIL},second-admin@example.com`
process.env.CORS_ORIGINS = 'https://app.example.com'

const mod = await import('../app.js')
await mod.ready

export const app = mod.app
export const { db, setUserAdmin } = await import('../db.js')

export function cleanupUploads() {
  fs.rmSync(uploadsDir, { recursive: true, force: true })
}

let counter = 0
// Registers a user through the API and returns { token, user, auth } where auth is the header value
export async function registerUser(overrides = {}) {
  counter += 1
  const body = {
    email: `user${counter}@example.com`,
    name: `User ${counter}`,
    password: 'secret123',
    ...overrides,
  }
  const res = await request(app).post('/api/auth/register').send(body)
  if (res.status !== 201)
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`)
  return { ...res.body, password: body.password, auth: `Bearer ${res.body.token}` }
}

let adminPromise = null
// A user promoted on the server side (created once per test file)
export function getAdmin() {
  adminPromise ||= registerUser().then(async (admin) => {
    await setUserAdmin(admin.user.id, true)
    return admin
  })
  return adminPromise
}

// Creates a material with one uploaded PDF as the given user
export async function createMaterial(
  user,
  fields = {},
  file = { name: 'plan.pdf', type: 'application/pdf', content: '%PDF-1.4 test' }
) {
  const f = { title: 'Fractions', subject: 'Математика', grade: '5', type: 'Конспект', ...fields }
  let req = request(app).post('/api/materials').set('Authorization', user.auth)
  for (const [k, v] of Object.entries(f)) req = req.field(k, v)
  return req.attach('file', Buffer.from(file.content), {
    filename: file.name,
    contentType: file.type,
  })
}
