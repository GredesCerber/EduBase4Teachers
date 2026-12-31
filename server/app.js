import './env.js'
import express from 'express'
import morgan from 'morgan'
import compression from 'compression'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import multer from 'multer'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import axios from 'axios'
import { parseHtml, findAll, findFirst, text, attr } from './html.js'
import { db, initDb, composeLetters, normalizeEmail, findUserByEmail, createUser, findUserById, findPasswordHash, createMaterial, listMaterialsByUser, listMaterialsFiltered, findMaterialById, deleteMaterialById, updateUserProfile, updateUserPassword, createMaterialFile, createMaterialFiles, listFilesByMaterialIds, updateMaterial, changeMaterialFiles, findMaterialFileById, deleteMaterialFileById, addFavorite, removeFavorite, listFavoriteMaterialIds, incrementViews, incrementDownloads, getBasicStats, createForumThread, listForumThreads, getForumThread, createForumPost, addForumPostFile, listForumPosts, listForumFilesByPostIds, listForumReactionsByPostIds, toggleForumReaction, countThreadLikes, userLikedThread, toggleThreadLike, changeForumThread, deleteForumPost, deleteForumThread, getForumPost } from './db.js'
import { resolveJwtSecret, resolveCorsOrigins, corsOriginCheck } from './config.js'
import catalog from '../shared/catalog.json' with { type: 'json' }

export const app = express()
const JWT_SECRET = resolveJwtSecret()
const MIN_PASSWORD_LENGTH = 6
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB
const MAX_FILES = 10
// The text fields sent with files: the largest form has six, and a long text takes much less than this
const MAX_TEXT_FIELDS = 6
const MAX_TEXT_SIZE = 256 * 1024
const UPLOAD_LIMITS = { fileSize: MAX_FILE_SIZE, fields: MAX_TEXT_FIELDS, fieldSize: MAX_TEXT_SIZE }
// The largest request with files: all of them at full size, and room for the text fields
const MAX_UPLOAD_SIZE = MAX_FILES * MAX_FILE_SIZE + 10 * 1024 * 1024
// A larger one gets this long, and as many bytes again, to come to its end before it is answered
const LARGE_UPLOAD_MS = 3000
// How long the connection stays open after an answer in the middle of a request
const ANSWER_HOLD_MS = 1000

// API errors carry a stable `code` that the client translates; `message` is an English
// description for API consumers and logs.
const ERROR_MESSAGES = {
  unauthorized: 'Unauthorized',
  forbidden: 'Forbidden',
  missing_fields: 'Missing fields',
  password_too_short: `Password too short (minimum ${MIN_PASSWORD_LENGTH} characters)`,
  email_in_use: 'Email already in use',
  invalid_credentials: 'Invalid email or password',
  wrong_current_password: 'Current password is incorrect',
  server_error: 'Server error',
  bad_request: 'The request could not be read',
  not_found: 'Not found',
  invalid_id: 'Invalid id',
  title_too_short: 'Title is too short',
  empty_message: 'Message is empty',
  invalid_reaction: 'Invalid reaction',
  main_file_required: 'A main file is required',
  invalid_file_path: 'Invalid file path',
  file_not_found: 'File not found',
  last_file: 'At least one file must remain',
  no_main_file: 'No file for this material',
  upload_error: 'Upload error',
  unsupported_file_type: 'Unsupported file type',
  file_too_large: 'File is too large',
  empty_file: 'File is empty',
  too_many_files: 'Too many files',
  invalid_subject: 'Unknown subject',
  invalid_type: 'Unknown material type',
  invalid_grade: 'Unknown grade',
}

// Subjects, material types and grades are stored as canonical values (Russian labels);
// the client shows translated labels from the same shared/catalog.json.
const SUBJECTS = new Set(catalog.subjects.map((s) => s.value))
const MATERIAL_TYPES = new Set(catalog.types.map((t) => t.value))
const GRADES = new Set(Array.from({ length: 11 }, (_, i) => String(i + 1)))

// Files multer stored for this request (array or single upload)
function uploadedFiles(req) {
  if (Array.isArray(req.files)) return req.files
  return req.file ? [req.file] : []
}

// Returns an error code for an unknown subject/type/grade, or null when all given values are valid
function catalogError({ subject, type, grade }) {
  if (subject !== undefined && !SUBJECTS.has(String(subject))) return 'invalid_subject'
  if (type !== undefined && !MATERIAL_TYPES.has(String(type))) return 'invalid_type'
  if (grade !== undefined && !GRADES.has(String(grade))) return 'invalid_grade'
  return null
}

// Best-effort removal of stored uploads that no database row will point to
async function removeUploads(files) {
  await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})))
}

// Best-effort removal of the files that deleted database rows pointed to
async function removeStoredFiles(rows) {
  await removeUploads(
    rows
      .filter((r) => String(r.file_url).includes('/uploads/'))
      .map((r) => ({ path: path.join(uploadsDir, path.basename(String(r.file_url))) }))
  )
}

// The address was taken after the check for it and before the write
function isEmailTaken(e) {
  return e?.code === 'SQLITE_CONSTRAINT' && String(e.message).includes('users.email')
}

function errorBody(code) {
  const body = { code, message: ERROR_MESSAGES[code] || code }
  if (code === 'password_too_short') body.min = MIN_PASSWORD_LENGTH
  return body
}

function sendError(res, status, code) {
  return res.status(status).json(errorBody(code))
}

// Every field of the API is plain text, a number or a flag
function hasNestedField(body) {
  return Object.values(body).some((v) => typeof v === 'object' && v !== null)
}

// Limits what is read of a request. Up to the largest allowed upload it is read to its end. A larger one, known by
// its Content-Length or by the bytes received, may still end within a short time and as many bytes again: a client
// that is sending gets the answer reliably only after its last byte. Then `refuse` is called.
// `exceeded` in the returned object tells whether the request is above the allowed size.
function limitUploadSize(req, refuse) {
  const size = { exceeded: false }
  let received = 0
  let timer
  const release = () => {
    clearTimeout(timer)
    req.off('data', count)
  }
  const stop = () => {
    release()
    refuse()
  }
  const exceed = () => {
    if (size.exceeded) return
    size.exceeded = true
    timer = setTimeout(stop, LARGE_UPLOAD_MS)
  }
  function count(chunk) {
    received += chunk.length
    if (received > MAX_UPLOAD_SIZE) exceed()
    if (received > 2 * MAX_UPLOAD_SIZE) stop()
  }
  if (Number(req.headers['content-length']) > MAX_UPLOAD_SIZE) exceed()
  req.on('data', count)
  req.once('end', release)
  req.once('close', release)
  return size
}

// Answers in the middle of a request, which is not read any further. The whole answer goes out first and the
// connection closes a little later: closing it at once would reset it, and the client could lose the answer.
function sendErrorAndClose(req, res, status, code) {
  req.unpipe()
  // multer reads the rest of a request that it refused
  req.removeAllListeners('readable')
  req.pause()
  const body = JSON.stringify(errorBody(code))
  res.status(status).type('json').set({ Connection: 'close', 'Content-Length': String(Buffer.byteLength(body)) })
  res.write(body)
  const timer = setTimeout(() => res.end(), ANSWER_HOLD_MS)
  res.once('close', () => {
    clearTimeout(timer)
    // Tells multer, which may still be storing a file, that the request is over
    req.destroy()
  })
}

// The multer parser with a count of the files in the request
function countFiles(req, parser) {
  req.fileCount = 0
  parser.on('file', () => (req.fileCount += 1))
  req.pipe(parser)
}

// Runs a multer middleware and refuses the request when a field is not plain or any of its files is empty.
// The size is known only after the file is stored, so fileFilter cannot check it.
function receiveUpload(receive) {
  return (req, res, done) => {
    // From here on the answer comes from the route
    let handedOn = false
    const size = limitUploadSize(req, () => {
      if (handedOn) return req.destroy()
      sendErrorAndClose(req, res, 400, req.fileCount > MAX_FILES ? 'too_many_files' : 'file_too_large')
    })
    receive(req, res, async (err) => {
      const files = uploadedFiles(req)
      if (res.headersSent) return removeUploads(files)
      handedOn = true
      if (err) return done(err)
      const nested = hasNestedField(req.body)
      if (!size.exceeded && !nested && files.every((f) => f.size > 0)) return done()
      await removeUploads(files)
      if (size.exceeded) return done(Object.assign(new Error('Upload too large'), { code: 'LIMIT_FILE_SIZE' }))
      done(nested ? Object.assign(new Error('Nested field'), { code: 'NESTED_FIELD' }) : Object.assign(new Error('Empty file'), { code: 'EMPTY_FILE' }))
    })
  }
}

// Map multer / fileFilter errors to API error codes
function sendUploadError(res, err) {
  if (err?.code === 'LIMIT_FILE_SIZE') return sendError(res, 400, 'file_too_large')
  if (err?.code === 'NESTED_FIELD') return sendError(res, 400, 'bad_request')
  if (err?.code === 'EMPTY_FILE') return sendError(res, 400, 'empty_file')
  if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') return sendError(res, 400, 'too_many_files')
  if (err?.message === 'Unsupported file type') return sendError(res, 400, 'unsupported_file_type')
  return sendError(res, 400, 'upload_error')
}

// Security and proxy sanity
app.disable('x-powered-by')
// If you use tunnels or reverse proxies in dev, this helps Express compute protocol/host correctly
app.set('trust proxy', true)

app.use(cors({ origin: corsOriginCheck(resolveCorsOrigins()), credentials: true }))
app.use(express.json())
// Express leaves the body undefined when a request has none; the routes check its fields
app.use((req, res, next) => {
  req.body ??= {}
  if (hasNestedField(req.body)) return sendError(res, 400, 'bad_request')
  next()
})
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'))
}
app.use(compression())
// Avoid 304 Not Modified on JSON responses which breaks client auth flow (Axios treats 304 as error)
app.set('etag', false)
// File links in responses are paths, so they work at any address the site is opened at.
// The database keeps /uploads/<file name> as is; rows of earlier versions also have the address of that time before it.
app.set('json replacer', (key, value) => {
  if (key !== 'file_url' || typeof value !== 'string') return value
  const idx = value.lastIndexOf('/uploads/')
  return idx === -1 ? value : `/uploads/${encodeURIComponent(value.slice(idx + '/uploads/'.length))}`
})
// Ensure auth endpoints are never cached
app.use((req, res, next) => {
  if (req.path.startsWith('/api/auth')) {
    res.set('Cache-Control', 'no-store, private, max-age=0')
  }
  next()
})

// ADMIN_EMAILS used to grant admin rights. Addresses are not verified, so it no longer does.
if (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL) {
  console.warn('[security] ADMIN_EMAILS is ignored: existing admins keep their rights, new ones are added with `npm run admin -- grant <email>`')
}

// Resolves once the schema exists; the entry point waits for it before listening
export const ready = initDb()

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, name: user.name, is_admin: !!user.is_admin }, JWT_SECRET, { expiresIn: '7d' })
}

// Positive integer id from a route param, or null
function parseId(value) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

// Admin rights come from the database, not from the (possibly stale) JWT claim
async function isAdminUser(userId) {
  const user = await findUserById(userId)
  return !!user?.is_admin
}

// Refuses a request without a valid token. An upload is read to its end first, within the limit of its size:
// an answer in the middle of it closes the connection, and the client sees a broken
// connection (502 through the Vite proxy) instead of 401.
function refuseUnauthorized(req, res) {
  const size = limitUploadSize(req, () => {
    if (res.headersSent) return req.destroy()
    sendErrorAndClose(req, res, 401, 'unauthorized')
  })
  if (!size.exceeded && !req.is('multipart/form-data')) return sendError(res, 401, 'unauthorized')
  req.once('end', () => {
    if (!res.headersSent) sendError(res, 401, 'unauthorized')
  })
}

// req.user comes from the token: only `sub` (the id) is reliable, the e-mail and the name may have changed since
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (!token) return refuseUnauthorized(req, res)
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.user = payload
    next()
  } catch {
    return refuseUnauthorized(req, res)
  }
}

// Optional auth: attach req.user if token is valid, otherwise continue silently
function optionalAuth(req, _res, next) {
  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (!token) return next()
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.user = payload
  } catch {}
  next()
}

// The sign-in form used to trim passwords, so accounts made with it have trimmed ones.
// The password counts as typed, or else without the spaces around it.
async function passwordMatches(typed, hash) {
  const password = String(typed)
  if (await bcrypt.compare(password, hash)) return true
  const trimmed = password.trim()
  return trimmed !== password && (await bcrypt.compare(trimmed, hash))
}

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, password } = req.body
    const email = normalizeEmail(req.body.email)
    if (!email || !name || !password) return sendError(res, 400, 'missing_fields')
    if (String(password).length < MIN_PASSWORD_LENGTH) return sendError(res, 400, 'password_too_short')
    const existing = await findUserByEmail(email)
    if (existing) return sendError(res, 409, 'email_in_use')
    const password_hash = await bcrypt.hash(String(password), 10)
    const user = await createUser({ email, name, password_hash })
    const token = signToken(user)
    return res.status(201).json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: !!user.is_admin } })
  } catch (e) {
    if (isEmailTaken(e)) return sendError(res, 409, 'email_in_use')
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) return sendError(res, 400, 'missing_fields')
  const user = await findUserByEmail(email)
  if (!user) return sendError(res, 401, 'invalid_credentials')
  const ok = await passwordMatches(password, user.password_hash)
  if (!ok) return sendError(res, 401, 'invalid_credentials')
    const token = signToken(user)
    return res.json({ token, user: { id: user.id, email: user.email, name: user.name, is_admin: !!user.is_admin } })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const user = await findUserById(req.user.sub)
    if (!user) return sendError(res, 404, 'not_found')
    return res.json({ user })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Update profile (name/email)
app.put('/api/auth/profile', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body
    const email = normalizeEmail(req.body.email)
    if (!name || !email) return sendError(res, 400, 'missing_fields')
    // If email is changing, ensure uniqueness
    const existing = await findUserByEmail(email)
    if (existing && existing.id !== req.user.sub) return sendError(res, 409, 'email_in_use')
    await updateUserProfile(req.user.sub, { name: String(name), email })
    const user = await findUserById(req.user.sub)
    return res.json({ user })
  } catch (e) {
    if (isEmailTaken(e)) return sendError(res, 409, 'email_in_use')
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Change password (requires current password)
app.post('/api/auth/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) return sendError(res, 400, 'missing_fields')
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) return sendError(res, 400, 'password_too_short')
    const currentHash = await findPasswordHash(req.user.sub)
    if (!currentHash) return sendError(res, 404, 'not_found')
    const ok = await passwordMatches(currentPassword, currentHash)
    if (!ok) return sendError(res, 401, 'wrong_current_password')
    const password_hash = await bcrypt.hash(String(newPassword), 10)
    await updateUserPassword(req.user.sub, password_hash)
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/stats', async (_req, res) => {
  try {
    const stats = await getBasicStats()
    res.json(stats)
  } catch (e) {
    sendError(res, 500, 'server_error')
  }
})

// Forum endpoints
// List threads
app.get('/api/forum/threads', optionalAuth, async (req, res) => {
  try {
    const { q = '', limit = 20, offset = 0, sort = 'new' } = req.query
    const safeSort = ['new','top','active'].includes(String(sort)) ? String(sort) : 'new'
    // Build orderBy SQL fragment
    let orderBy = 'datetime(coalesce(t.last_post_at, t.created_at)) DESC'
    if (safeSort === 'top') orderBy = 'likes_count DESC, datetime(coalesce(t.last_post_at, t.created_at)) DESC'
    if (safeSort === 'active') orderBy = 'datetime(coalesce(t.last_post_at, t.created_at)) DESC'
    // list with dynamic order; we inject the fragment by string replace in db layer call
    const items = await listForumThreads({ q, limit, offset, sort: safeSort })
    // If user authenticated, mark my_like
    const uid = req.user?.sub || null
    if (uid) {
      for (const t of items) {
        t.my_like = await new Promise((resolve) => db.get('SELECT 1 FROM forum_thread_likes WHERE thread_id = ? AND user_id = ?', [t.id, uid], (e, r) => resolve(!!r)))
      }
    }
    res.json({ threads: items })
  } catch (e) {
    console.error(e)
    sendError(res, 500, 'server_error')
  }
})

// Create thread (auth)
app.post('/api/forum/threads', authMiddleware, async (req, res) => {
  try {
    const { title } = req.body
    if (!title || String(title).trim().length < 3) return sendError(res, 400, 'title_too_short')
    const th = await createForumThread({ user_id: req.user.sub, title: composeLetters(title).trim() })
    res.status(201).json({ thread: th })
  } catch (e) {
    console.error(e)
    sendError(res, 500, 'server_error')
  }
})

// Get a thread with its latest posts (optional auth to include my reactions).
// `has_more` tells that there are earlier ones: ask for them with ?before=<id of the first post received>
app.get('/api/forum/threads/:id', optionalAuth, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const thread = await getForumThread(id)
    if (!thread) return sendError(res, 404, 'not_found')
    const before = req.query.before === undefined ? null : parseId(req.query.before)
    if (req.query.before !== undefined && before === null) return sendError(res, 400, 'invalid_id')
    const posts = await listForumPosts(id, { limit: 100, before })
    const has_more = posts.length > 0 && (await listForumPosts(id, { limit: 1, before: posts[0].id })).length > 0
    const postIds = posts.map((p) => p.id)
    const files = await listForumFilesByPostIds(postIds)
    const reactions = await listForumReactionsByPostIds(postIds)
    const groupedFiles = new Map()
    for (const f of files) {
      const arr = groupedFiles.get(f.post_id) || []
      arr.push(f)
      groupedFiles.set(f.post_id, arr)
    }
    const groupedReactions = new Map()
    for (const r of reactions) {
      const arr = groupedReactions.get(r.post_id) || []
      arr.push(r)
      groupedReactions.set(r.post_id, arr)
    }
    const userId = req.user?.sub || null
    const enriched = posts.map((p) => {
      const pf = groupedFiles.get(p.id) || []
      const pr = groupedReactions.get(p.id) || []
      const likes = pr.filter((r) => r.type === 'like').length
      const dislikes = pr.filter((r) => r.type === 'dislike').length
      const emojiCounts = {}
      for (const r of pr) if (r.type === 'emoji' && r.emoji) {
        emojiCounts[r.emoji] = (emojiCounts[r.emoji] || 0) + 1
      }
      const my = userId ? pr.filter((r) => r.user_id === userId).map((r) => ({ type: r.type, emoji: r.emoji || null })) : []
      return { ...p, files: pf, reactions: { likes, dislikes, emojis: emojiCounts, my } }
    })
    // Add likes meta for thread
    const likes = await countThreadLikes(id)
    const my_like = req.user?.sub ? await userLikedThread(id, req.user.sub) : false
    res.json({ thread: { ...thread, likes_count: likes, my_like }, posts: enriched, has_more })
  } catch (e) {
    console.error(e)
    sendError(res, 500, 'server_error')
  }
})

// Toggle like for a thread
app.post('/api/forum/threads/:id/like', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    if (!(await getForumThread(id))) return sendError(res, 404, 'not_found')
    await toggleThreadLike({ thread_id: id, user_id: req.user.sub })
    const likes = await countThreadLikes(id)
    const my_like = await userLikedThread(id, req.user.sub)
    res.json({ likes_count: likes, my_like })
  } catch (e) {
    console.error(e)
    sendError(res, 500, 'server_error')
  }
})

// Post a message with optional files (auth)
app.post('/api/forum/threads/:id/posts', authMiddleware, (req, res) => {
  receiveUpload(forumUpload.array('files', MAX_FILES))(req, res, async (err) => {
    const files = uploadedFiles(req)
    // The message exists from here on, and its files belong to it
    let posted = false
    // A message that is not saved leaves nothing on disk
    const reject = async (status, code) => {
      if (!posted) await removeUploads(files)
      return sendError(res, status, code)
    }
    try {
      if (err) return sendUploadError(res, err)
      const id = parseId(req.params.id)
      if (id === null) return await reject(400, 'invalid_id')
      const content = String(req.body.content || '').trim()
      if (!content && files.length === 0) return sendError(res, 400, 'empty_message')
      const postId = await changeForumThread(id, async () => {
        if (!(await getForumThread(id))) return null
        const post = await createForumPost({ thread_id: id, user_id: req.user.sub, content })
        posted = true
        for (const f of files) {
          try {
            const name = decodeAndSanitizeOriginal(f.originalname)
            await addForumPostFile({ post_id: post.id, file_url: `/uploads/${f.filename}`, file_name: name, size: f.size, mime_type: f.mimetype })
          } catch (e) {
            console.warn('Failed to record a file of forum post', post.id, e?.message)
            await removeUploads([f])
          }
        }
        return post.id
      })
      if (postId === null) return await reject(404, 'not_found')
      return res.status(201).json({ postId })
    } catch (e) {
      console.error(e)
      return reject(500, 'server_error')
    }
  })
})

// Delete a message with its files (its author or an admin)
app.delete('/api/forum/posts/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const post = await getForumPost(id)
    if (!post) return sendError(res, 404, 'not_found')
    if (post.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')
    await removeStoredFiles(await deleteForumPost(post))
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Delete a thread with all its messages and files (admin)
app.delete('/api/forum/threads/:id', authMiddleware, async (req, res) => {
  try {
    if (!(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    if (!(await getForumThread(id))) return sendError(res, 404, 'not_found')
    await removeStoredFiles(await deleteForumThread(id))
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Toggle reaction for a post (auth)
app.post('/api/forum/posts/:id/react', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const { type, emoji } = req.body
    const allowed = ['like', 'dislike', 'emoji']
    if (!allowed.includes(String(type))) return sendError(res, 400, 'invalid_reaction')
    if (!(await getForumPost(id))) return sendError(res, 404, 'not_found')
    await toggleForumReaction({ post_id: id, user_id: req.user.sub, type: String(type), emoji: emoji ? String(emoji) : null })
    // Return updated counts for this post
    const rs = await listForumReactionsByPostIds([id])
    const pr = rs.filter((r) => r.post_id === id)
    const likes = pr.filter((r) => r.type === 'like').length
    const dislikes = pr.filter((r) => r.type === 'dislike').length
    const emojiCounts = {}
    for (const r of pr) if (r.type === 'emoji' && r.emoji) {
      emojiCounts[r.emoji] = (emojiCounts[r.emoji] || 0) + 1
    }
    const my = pr.filter((r) => r.user_id === req.user.sub).map((r) => ({ type: r.type, emoji: r.emoji || null }))
    res.json({ reactions: { likes, dislikes, emojis: emojiCounts, my } })
  } catch (e) {
    console.error(e)
    sendError(res, 500, 'server_error')
  }
})

// Simple in-memory cache for news
let informCache = { ts: 0, data: [] }
const INFORM_SOURCES = [
  { url: 'https://www.inform.kz/category/obrazovanie_s501', referer: 'https://www.inform.kz/category/obrazovanie_s501' },
  { url: 'https://www.inform.kz/tag/obrazovanie_t106', referer: 'https://www.inform.kz/tag/obrazovanie_t106' },
]
// Scrape Inform.kz education category/tag pages
app.get('/api/news/inform', async (_req, res) => {
  const now = Date.now()
  if (informCache.data.length && now - informCache.ts < 5 * 60 * 1000) {
    return res.json({ items: informCache.data, cached: true })
  }

  const baseHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
    'Accept-Encoding': 'gzip, deflate, br',
    'Cache-Control': 'max-age=0',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-User': '?1',
    'Pragma': 'no-cache',
    'Cookie': 'lng=ru',
  }

  const proxify = (u) => {
    const s = String(u || '').trim()
    if (!s) return ''
    if (s.startsWith('/api/news/image')) return s
    return `/api/news/image?u=${encodeURIComponent(s)}`
  }

  function absolutize(u) {
    if (!u) return ''
    if (u.startsWith('//')) return `https:${u}`
    if (u.startsWith('/')) return `https://www.inform.kz${u}`
    return u
  }

  function pickFromSrcset(srcset) {
    try {
      const parts = String(srcset).split(',').map((s) => s.trim()).filter(Boolean)
      if (!parts.length) return ''
      const last = parts[parts.length - 1].split(' ')[0]
      return last || ''
    } catch {
      return ''
    }
  }

  function extractImage(root) {
    const img = findFirst(root, 'img')
    const candidates = []
    const imgSrc =
      attr(img, 'data-src') ||
      attr(img, 'data-original') ||
      attr(img, 'data-lazy-src') ||
      attr(img, 'data-lazysrc') ||
      attr(img, 'data-ll-src') ||
      attr(img, 'src') ||
      ''
    const imgSrcset = attr(img, 'data-srcset') || attr(img, 'data-lazy-srcset') || attr(img, 'srcset') || ''
    if (imgSrcset) candidates.push(pickFromSrcset(imgSrcset))
    if (imgSrc) candidates.push(imgSrc)
    for (const source of findAll(root, 'picture source')) {
      const ss = attr(source, 'data-srcset') || attr(source, 'srcset') || ''
      if (ss) candidates.push(pickFromSrcset(ss))
    }
    const styleBg = (attr(root, 'style') || '').match(/background-image:\s*url\(['\"]?([^'\")]+)['\"]?\)/i)
    if (styleBg && styleBg[1]) candidates.push(styleBg[1])
    for (const c of candidates.map((x) => (x || '').trim()).filter(Boolean)) {
      const abs = absolutize(c)
      if (abs && !abs.startsWith('data:')) return abs
    }
    return ''
  }

  function isLikelyAd({ root, title, href, image }) {
    const t = (title || '').toLowerCase()
    const h = (href || '').toLowerCase()
    const im = (image || '').toLowerCase()
    const cls = (attr(root, 'class') || '').toLowerCase()
    const allText = text(root).toLowerCase()
    const adWords = ['реклама', 'на правах рекламы', 'promo', 'промо', 'реклам', 'sponsor', 'sponsored', 'adv', 'banner', 'adfox']
    if (adWords.some((w) => t.includes(w) || allText.includes(w))) return true
    if (adWords.some((w) => cls.includes(w))) return true
    if (adWords.some((w) => h.includes(w))) return true
    if (adWords.some((w) => im.includes(w))) return true
    return false
  }

  async function mapLimit(arr, limit, fn) {
    const ret = []
    const executing = []
    for (const [i, item] of arr.entries()) {
      const p = Promise.resolve().then(() => fn(item, i))
      ret.push(p)
      if (limit > 0) {
        const e = p.then(() => executing.splice(executing.indexOf(e), 1))
        executing.push(e)
        if (executing.length >= limit) await Promise.race(executing)
      }
    }
    return Promise.all(ret)
  }

  let lastError = null

  for (const source of INFORM_SOURCES) {
    try {
      const headers = { ...baseHeaders, Referer: source.referer || source.url }
      const response = await axios.get(source.url, { headers, timeout: 8000 })
      const page = parseHtml(response.data)
      const items = []

      for (const root of findAll(page, '.tagpageCard, .catpageCard, .list-news__item, .news__item, article')) {
        const linkEl = findFirst(root, 'a')
        let href = attr(linkEl, 'href') || attr(root, 'href') || ''
        href = absolutize(href)
        const title = (
          text(findFirst(root, '.tagpageCard_title, .catpageCard_title')) ||
          attr(linkEl, 'title') ||
          text(linkEl) ||
          text(findFirst(root, 'h2, h3')) ||
          ''
        ).trim()
        const image = extractImage(root)
        const summary = (
          text(findFirst(root, '.tagpageCard_desc, .tagpageCard_intro, .catpageCard_desc, .catpageCard_intro, .list-news__desc, .news__desc, .article__desc')) ||
          text(findFirst(root, 'p')) ||
          ''
        ).trim()
        const dateText = (
          text(findFirst(root, '.tagpageCard_time, .catpageCard_time')) ||
          attr(findFirst(root, 'time'), 'datetime') ||
          findAll(root, 'time').map(text).join('') ||
          ''
        ).trim()
        if (!title || !href) continue
        if (isLikelyAd({ root, title, href, image })) continue
        items.push({ title, url: href, image: image ? proxify(image) : null, summary: summary || null, publishedAt: dateText || null })
      }

      if (!items.length) continue

      const initial = items.slice(0, 20)
      informCache = { ts: now, data: initial }

      const needOg = items.filter((it) => !it.image)
      if (needOg.length) {
        setImmediate(async () => {
          try {
            await mapLimit(needOg.slice(0, 20), 4, async (it) => {
              try {
                const articleHeaders = { ...headers, Referer: it.url }
                const response = await axios.get(it.url, { headers: articleHeaders, timeout: 10000 })
                const article = parseHtml(response.data)
                let img =
                  attr(findFirst(article, 'meta[property="og:image"]'), 'content') ||
                  attr(findFirst(article, 'meta[name="twitter:image"]'), 'content') ||
                  attr(findFirst(article, 'meta[itemprop="image"]'), 'content') ||
                  attr(findFirst(article, 'link[rel="image_src"]'), 'href') ||
                  ''
                if (!img) {
                  const aimg =
                    attr(findFirst(article, 'article img'), 'src') ||
                    attr(findFirst(article, 'article img'), 'data-src') ||
                    attr(findFirst(article, 'img'), 'data-src') ||
                    attr(findFirst(article, 'img'), 'src') ||
                    ''
                  img = aimg
                  if (!img) {
                    const ss = attr(findFirst(article, 'article img'), 'data-srcset') || attr(findFirst(article, 'article img'), 'srcset') || ''
                    if (ss) img = pickFromSrcset(ss)
                  }
                }
                img = (img || '').trim()
                if (img) {
                  const abs = absolutize(img)
                  if (abs && !abs.startsWith('data:')) it.image = proxify(abs)
                }
              } catch {}
            })
            informCache = { ts: Date.now(), data: items.slice(0, 20) }
          } catch {}
        })
      }

      return res.json({ items: initial, cached: false })
    } catch (e) {
      lastError = e
      console.warn('Inform.kz source failed', source.url, e?.message)
    }
  }

  console.error('Inform.kz scrape error', lastError?.message)
  const fallback = Array.isArray(informCache.data) ? informCache.data : []
  // `unavailable` lets the client tell "the source refused or is offline" from "no news"
  return res.status(200).json({ items: fallback, cached: true, unavailable: fallback.length === 0 })
})

// Secure image proxy for news (to bypass hotlink restrictions)
app.get('/api/news/image', async (req, res) => {
  try {
    const u = String(req.query.u || '')
    if (!u) return res.status(400).end()
    let url
    try { url = new URL(u) } catch { return res.status(400).end() }
    const allowedHosts = new Set([
      'www.inform.kz', 'inform.kz',
      'static.inform.kz', 's.inform.kz',
      'cdn.inform.kz', 'img.inform.kz'
    ])
    if (!allowedHosts.has(url.hostname)) return res.status(403).end()
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Referer': 'https://www.inform.kz/',
      'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
      'Accept-Encoding': 'gzip, deflate, br',
    }
    const r = await axios.get(url.toString(), { headers, timeout: 10000, responseType: 'arraybuffer', validateStatus: (s) => s >= 200 && s < 400 })
    const ct = String(r.headers['content-type'] || '')
    // Only pass through real images; anything else (HTML, JSON, redirects) is treated like an upstream failure
    if (!ct.toLowerCase().startsWith('image/')) return res.status(204).end()
    res.setHeader('Content-Type', ct)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'public, max-age=1800, immutable')
    return res.send(Buffer.from(r.data))
  } catch (e) {
    return res.status(204).end()
  }
})

// Static for uploaded files
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
function expandPath(p) {
  if (!p) return ''
  let out = String(p)
  out = out.replace(/%([^%]+)%/g, (_m, v) => process.env[String(v)] || _m)
  out = out.replace(/\${([^}]+)}/g, (_m, v) => process.env[String(v)] || _m)
  if (out.startsWith('~')) out = path.join(process.env.HOME || process.env.USERPROFILE || '', out.slice(1))
  if (!path.isAbsolute(out)) out = path.resolve(__dirname, out)
  return out
}

const uploadsDir = process.env.UPLOADS_DIR ? expandPath(process.env.UPLOADS_DIR) : path.join(__dirname, 'uploads')
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })
// Only images and PDFs may render inline; everything else is forced to download. nosniff stops MIME guessing.
const INLINE_UPLOAD_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf'])
app.use('/uploads', express.static(uploadsDir, {
  maxAge: '7d',
  immutable: true,
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!INLINE_UPLOAD_EXTENSIONS.has(path.extname(filePath).toLowerCase())) {
      // The name the file was uploaded with, without the stamp that makes it unique on disk
      res.attachment(path.basename(filePath).replace(/^\d+_____/, ''))
    }
  },
}))

// Multer config
function decodeAndSanitizeOriginal(name) {
  try {
    // Many browsers send filename in latin1; convert to utf8 to avoid mojibake (e.g., "Ð¡ÐÐ ...")
    const decoded = Buffer.from(name, 'latin1').toString('utf8')
    // Keep only the base name and replace Windows-illegal characters; allow Cyrillic/Kazakh letters
    const base = path.basename(decoded)
    return base.replace(/[<>:"/\\|?*]/g, '_')
  } catch {
    return path.basename(name)
  }
}
const allowedMimes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
])

// A file name on disk may take 255 bytes, and a Cyrillic letter takes two. Shortens the name
// (not the extension) to leave room for the stamp; the database keeps the full name.
function shortenForDisk(name, maxBytes = 200) {
  // After the last dot of "1. Lesson plan" there is no extension
  const ext = Buffer.byteLength(path.extname(name)) <= 16 ? path.extname(name) : ''
  const stem = [...path.basename(name, ext)]
  while (stem.length && Buffer.byteLength(stem.join('') + ext) > maxBytes) stem.pop()
  return stem.join('') + ext
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    // Random digits: files with the same name can arrive in the same millisecond
    const stamp = `${Date.now()}${String(crypto.randomInt(1e9)).padStart(9, '0')}`
    const original = decodeAndSanitizeOriginal(file.originalname)
    // Preserve (decoded) original name; prepend the stamp for uniqueness
    cb(null, `${stamp}_____${shortenForDisk(original)}`)
  },
})

const upload = multer({
  storage,
  limits: UPLOAD_LIMITS,
  streamHandler: countFiles,
  fileFilter: (_req, file, cb) => {
    if (allowedMimes.has(file.mimetype)) cb(null, true)
    else cb(new Error('Unsupported file type'))
  },
})

// Forum uploads: allow a broader, but still safe set of types
const allowedForumMimes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/vnd.rar',
  'application/x-7z-compressed',
])

const forumUpload = multer({
  storage,
  limits: UPLOAD_LIMITS,
  streamHandler: countFiles,
  fileFilter: (_req, file, cb) => {
    if (allowedForumMimes.has(file.mimetype)) return cb(null, true)
    // Allow some files that come as octet-stream based on extension
    if (file.mimetype === 'application/octet-stream') {
      const ext = String(file.originalname || '').toLowerCase().split('.').pop()
      const allowedExt = new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','txt','jpg','jpeg','png','gif','webp','zip','rar','7z'])
      if (ext && allowedExt.has(ext)) return cb(null, true)
    }
    return cb(new Error('Unsupported file type'))
  },
})

// Create material with optional file upload (auth required)
app.post('/api/materials', authMiddleware, (req, res) => {
  receiveUpload(upload.array('file', MAX_FILES))(req, res, async (err) => {
    let materialStored = false
    try {
      if (err) return sendUploadError(res, err)
      const files = Array.isArray(req.files) ? req.files : []
      const { title, subject, grade, type, link, description } = req.body
      if (!String(title ?? '').trim() || !subject || !grade || !type) {
        await removeUploads(files)
        return sendError(res, 400, 'missing_fields')
      }
      const badCatalog = catalogError({ subject, type, grade })
      if (badCatalog) {
        // Do not leave the rejected upload behind
        await removeUploads(files)
        return sendError(res, 400, badCatalog)
      }
      if (!files.length) return sendError(res, 400, 'main_file_required')

      const author = await findUserById(req.user.sub)
      const main = files[0]
      const originalName = decodeAndSanitizeOriginal(main.originalname)
      const created = await createMaterial({
        user_id: req.user.sub,
        title: composeLetters(title),
        subject: String(subject),
        grade: String(grade),
        type: String(type),
        description: description ? composeLetters(description) : null,
        link: link ? String(link) : null,
        file_url: `/uploads/${main.filename}`,
        file_name: originalName,
        size: main.size,
        mime_type: main.mimetype,
      })
      materialStored = true
      // Save any remaining uploaded files as additional main files
      const extras = files.slice(1)
      for (const f of extras) {
        try {
          const name = decodeAndSanitizeOriginal(f.originalname)
          await createMaterialFile({ material_id: created.id, file_url: `/uploads/${f.filename}`, file_name: name, is_main: 1, size: f.size, mime_type: f.mimetype })
        } catch (e) {
          console.warn('Failed to create extra attachment for material', created.id, e?.message)
          await removeUploads([f])
        }
      }
      // Attach author for client convenience
      return res.status(201).json({ material: { ...created, author_name: author.name, author_id: req.user.sub } })
    } catch (e) {
      console.error(e)
      if (!materialStored) await removeUploads(uploadedFiles(req))
      return sendError(res, 500, 'server_error')
    }
  })
})

// Public list of all materials
app.get('/api/materials', async (req, res) => {
  try {
    const { q = '', subject = '', grade = '', type = '', limit = '20', offset = '0', sort = 'new', favorite } = req.query || {}
    // Normalize and clamp inputs to prevent abuse and reduce SQL injection surface
    const clamp = (n, min, max, d) => { const v = Number.isFinite(Number(n)) ? Number(n) : d; return Math.trunc(Math.min(Math.max(v, min), max)) }
    const norm = {
      q: String(q || '').slice(0, 200),
      subject: String(subject || '').slice(0, 100),
      grade: String(grade || '').slice(0, 100),
      type: String(type || '').slice(0, 100),
      limit: clamp(limit, 1, 100, 20),
      offset: clamp(offset, 0, 10000, 0),
      sort: ['new', 'popular', 'relevance'].includes(String(sort)) ? String(sort) : 'new',
    }
    const favoriteOfUserId = favorite && String(favorite) === '1' && req.headers.authorization ? (() => {
      try {
        const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
        if (!token) return null
        const payload = jwt.verify(token, JWT_SECRET)
        return payload?.sub || null
      } catch { return null }
    })() : null
    const items = await listMaterialsFiltered({ q: norm.q, subject: norm.subject, grade: norm.grade, type: norm.type, limit: norm.limit, offset: norm.offset, sort: norm.sort, favoriteOfUserId })
    const ids = items.map((m) => m.id)
    const files = await listFilesByMaterialIds(ids)
    const filesMap = files.reduce((acc, f) => {
      acc[f.material_id] = acc[f.material_id] || []
      acc[f.material_id].push(f)
      return acc
    }, {})
    const enriched = items.map((m) => ({ ...m, attachments: filesMap[m.id] || [] }))
    return res.json({ materials: enriched })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Authenticated list of materials for the current user
app.get('/api/materials/mine', authMiddleware, async (req, res) => {
  try {
    const items = await listMaterialsByUser(req.user.sub)
    const ids = items.map((m) => m.id)
    const files = await listFilesByMaterialIds(ids)
    const filesMap = files.reduce((acc, f) => {
      acc[f.material_id] = acc[f.material_id] || []
      acc[f.material_id].push(f)
      return acc
    }, {})
    const enriched = items.map((m) => ({ ...m, attachments: filesMap[m.id] || [] }))
    return res.json({ materials: enriched })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Favorites endpoints
app.get('/api/materials/favorites', authMiddleware, async (req, res) => {
  try {
    // Reuse filtered list with favoriteOfUserId
    const items = await listMaterialsFiltered({ favoriteOfUserId: req.user.sub, limit: 100, offset: 0, sort: 'new' })
    const ids = items.map((m) => m.id)
    const files = await listFilesByMaterialIds(ids)
    const filesMap = files.reduce((acc, f) => { (acc[f.material_id] ||= []).push(f); return acc }, {})
    const enriched = items.map((m) => ({ ...m, attachments: filesMap[m.id] || [] }))
    return res.json({ materials: enriched })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

app.post('/api/materials/:id/favorite', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
    await addFavorite(req.user.sub, id)
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

app.delete('/api/materials/:id/favorite', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    await removeFavorite(req.user.sub, id)
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Views counter
app.post('/api/materials/:id/view', async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
    await incrementViews(id)
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Delete a material completely (DB row + uploaded file). Only owner or admin can delete.
app.delete('/api/materials/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
  if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')

    // Remove file if exists
    if (mat.file_url) {
      const idx = String(mat.file_url).lastIndexOf('/uploads/')
      if (idx !== -1) {
        const rel = String(mat.file_url).slice(idx + '/uploads/'.length)
        // Prevent directory traversal
        const safeRel = path.basename(rel)
        const filePath = path.join(uploadsDir, safeRel)
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
        } catch (e) {
          console.warn('Failed to delete file:', filePath, e?.message)
        }
      }
    }

    // Remove attachment files if exist
    try {
      const attachments = await listFilesByMaterialIds([id])
      for (const f of attachments) {
        const idx2 = String(f.file_url).lastIndexOf('/uploads/')
        if (idx2 !== -1) {
          const rel2 = String(f.file_url).slice(idx2 + '/uploads/'.length)
          const safeRel2 = path.basename(rel2)
          const filePath2 = path.join(uploadsDir, safeRel2)
          if (fs.existsSync(filePath2)) {
            try { fs.unlinkSync(filePath2) } catch (e) { console.warn('Failed to delete attachment:', filePath2, e?.message) }
          }
        }
      }
    } catch (e) {
      console.warn('Failed to cleanup attachments for material', id, e?.message)
    }

    const result = await deleteMaterialById(id)
    if (result.changes === 0) return sendError(res, 404, 'not_found')
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Edit material fields (owner or admin)
app.put('/api/materials/:id', authMiddleware, (req, res) => {
  receiveUpload(upload.single('file'))(req, res, async (err) => {
    let unrecorded = uploadedFiles(req)
    // A request that is not carried out leaves nothing on disk
    const reject = async (status, code) => {
      await removeUploads(unrecorded)
      return sendError(res, status, code)
    }
    try {
      if (err) return sendUploadError(res, err)
      const id = parseId(req.params.id)
      if (id === null) return await reject(400, 'invalid_id')
      const mat = await findMaterialById(id)
      if (!mat) return await reject(404, 'not_found')
      if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return await reject(403, 'forbidden')

      const { title, subject, grade, type, description, link } = req.body
      if (title !== undefined && !String(title ?? '').trim()) return await reject(400, 'missing_fields')
      const badCatalog = catalogError({ subject, type, grade })
      if (badCatalog) return await reject(400, badCatalog)
      const fields = {}
      if (title !== undefined) fields.title = composeLetters(title)
      if (subject !== undefined) fields.subject = String(subject)
      if (grade !== undefined) fields.grade = String(grade)
      if (type !== undefined) fields.type = String(type)
      if (description !== undefined) fields.description = composeLetters(description)
      if (link !== undefined) fields.link = link === null ? null : String(link)

      // Handle replacing main file
      const file = req.file
      let replacedPath = null
      if (file) {
        if (mat.file_url) {
          const idx = String(mat.file_url).lastIndexOf('/uploads/')
          if (idx !== -1) {
            const rel = String(mat.file_url).slice(idx + '/uploads/'.length)
            const safeRel = path.basename(rel)
            replacedPath = path.join(uploadsDir, safeRel)
          }
        }
        const originalName = decodeAndSanitizeOriginal(file.originalname)
        fields.file_url = `/uploads/${file.filename}`
        fields.file_name = originalName
        fields.size = file.size
        fields.mime_type = file.mimetype
      }

      await updateMaterial(id, fields)
      unrecorded = []
      // The previous file goes only after the database points to the new one
      if (replacedPath) {
        try { if (fs.existsSync(replacedPath)) fs.unlinkSync(replacedPath) } catch (e) { console.warn('Failed to delete old file:', replacedPath, e?.message) }
      }
      const after = await findMaterialById(id)
      return res.json({ material: after })
    } catch (e) {
      console.error(e)
      return reject(500, 'server_error')
    }
  })
})

// Adds the uploaded files to a material (owner or admin). A request that is not carried out leaves nothing on disk.
function addMaterialFiles(isMain) {
  return (req, res) => {
    receiveUpload(upload.array('files', MAX_FILES))(req, res, async (err) => {
      let unrecorded = uploadedFiles(req)
      const reject = async (status, code) => {
        await removeUploads(unrecorded)
        return sendError(res, status, code)
      }
      try {
        // Multer has already removed the files itself
        if (err) return sendUploadError(res, err)
        const id = parseId(req.params.id)
        if (id === null) return await reject(400, 'invalid_id')
        const mat = await findMaterialById(id)
        if (!mat) return await reject(404, 'not_found')
        if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return await reject(403, 'forbidden')
        const files = await createMaterialFiles(
          id,
          unrecorded.map((f) => ({
            file_url: `/uploads/${f.filename}`,
            file_name: decodeAndSanitizeOriginal(f.originalname),
            is_main: isMain ? 1 : 0,
            size: f.size,
            mime_type: f.mimetype,
          }))
        )
        unrecorded = []
        return res.status(201).json({ files })
      } catch (e) {
        console.error(e)
        return reject(500, 'server_error')
      }
    })
  }
}

// Additional files
app.post('/api/materials/:id/files', authMiddleware, addMaterialFiles(false))

// Additional MAIN files: they do not replace the existing main file
app.post('/api/materials/:id/mains', authMiddleware, addMaterialFiles(true))

// Mark existing attachment as MAIN (owner or admin); does not demote others
app.post('/api/files/:id/mark-main', authMiddleware, async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const row = await findMaterialFileById(id)
    if (!row) return sendError(res, 404, 'not_found')
    const mat = await findMaterialById(row.material_id)
    if (!mat) return sendError(res, 404, 'not_found')
  if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')
    await updateMaterial(row.material_id, {}) // no-op to ensure id is valid
    // Set flag
    await new Promise((resolve, reject) => {
      db.run('UPDATE material_files SET is_main = 1 WHERE id = ?', [id], function (err) {
        if (err) return reject(err)
        resolve()
      })
    })
    const files = await listFilesByMaterialIds([row.material_id])
    return res.json({ ok: true, files })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// List files for a material
app.get('/api/materials/:id/files', async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const files = await listFilesByMaterialIds([id])
    return res.json({ files })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Download individual attachment by file id
app.get('/api/files/:id/download', async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const row = await findMaterialFileById(id)
    if (!row) return sendError(res, 404, 'not_found')
    const idx = String(row.file_url).lastIndexOf('/uploads/')
    if (idx === -1) return sendError(res, 400, 'invalid_file_path')
    const rel = String(row.file_url).slice(idx + '/uploads/'.length)
    const safeRel = path.basename(rel)
    const filePath = path.join(uploadsDir, safeRel)
    if (!fs.existsSync(filePath)) return sendError(res, 404, 'file_not_found')
    try { await incrementDownloads(row.material_id) } catch {}
    return res.download(filePath, row.file_name)
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// A route that takes files away from a material. Such requests are carried out one after another.
const changesFiles = (handler) => (req, res) => changeMaterialFiles(() => handler(req, res))

// Delete individual attachment file (owner or admin)
app.delete('/api/files/:id', authMiddleware, changesFiles(async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const row = await findMaterialFileById(id)
    if (!row) return sendError(res, 404, 'not_found')
    const mat = await findMaterialById(row.material_id)
    if (!mat) return sendError(res, 404, 'not_found')
  if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')

    // Enforce at least one file must remain for the material
    const allFiles = await listFilesByMaterialIds([row.material_id])
    const total = (mat.file_url ? 1 : 0) + allFiles.length
    if (total <= 1) {
      return sendError(res, 400, 'last_file')
    }

    // Try to remove physical file
    try {
      const idx = String(row.file_url).lastIndexOf('/uploads/')
      if (idx !== -1) {
        const rel = String(row.file_url).slice(idx + '/uploads/'.length)
        const safeRel = path.basename(rel)
        const filePath = path.join(uploadsDir, safeRel)
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      }
    } catch (e) {
      console.warn('Failed to remove attachment file from disk', e?.message)
    }

    await deleteMaterialFileById(id)
    return res.json({ ok: true })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
}))

// Delete legacy main file of a material (owner or admin); requires at least one other file to remain
app.delete('/api/materials/:id/main', authMiddleware, changesFiles(async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
  if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')
    if (!mat.file_url) return sendError(res, 400, 'no_main_file')

    const others = await listFilesByMaterialIds([id])
    if (!others || others.length === 0) {
      return sendError(res, 400, 'last_file')
    }

    // Remove physical file
    try {
      const idx = String(mat.file_url).lastIndexOf('/uploads/')
      if (idx !== -1) {
        const rel = String(mat.file_url).slice(idx + '/uploads/'.length)
        const safeRel = path.basename(rel)
        const filePath = path.join(uploadsDir, safeRel)
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      }
    } catch (e) {
      console.warn('Failed to remove main file from disk', e?.message)
    }

    // Null out main file fields
    await updateMaterial(id, { file_url: null, file_name: null, size: null, mime_type: null })
    const updated = await findMaterialById(id)
    const files = await listFilesByMaterialIds([id])
    return res.json({ ok: true, material: updated, files })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
}))

// Promote an attachment to be the main file of a material (owner or admin)
app.post('/api/materials/:id/files/:fileId/make-main', authMiddleware, changesFiles(async (req, res) => {
  try {
    const id = parseId(req.params.id)
    const fileId = parseId(req.params.fileId)
    if (id === null || fileId === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
  if (mat.user_id !== req.user.sub && !(await isAdminUser(req.user.sub))) return sendError(res, 403, 'forbidden')
    const row = await findMaterialFileById(fileId)
    if (!row || row.material_id !== id) return sendError(res, 404, 'file_not_found')

    // Move current main to attachments (if exists)
    if (mat.file_url && mat.file_name) {
      try {
        await createMaterialFile({
          material_id: id,
          file_url: mat.file_url,
          file_name: mat.file_name,
          size: mat.size || null,
          mime_type: mat.mime_type || null,
        })
      } catch (e) {
        console.warn('Failed to archive previous main file', e?.message)
      }
    }

    // Update material to use the attachment as main
    await updateMaterial(id, {
      file_url: row.file_url,
      file_name: row.file_name,
      size: row.size || null,
      mime_type: row.mime_type || null,
    })
    // Remove the attachment row (now it's main)
    await deleteMaterialFileById(fileId)

    const updated = await findMaterialById(id)
    const files = await listFilesByMaterialIds([id])
    return res.json({ material: updated, files })
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
}))

// Download a material with the original filename
app.get('/api/materials/:id/download', async (req, res) => {
  try {
    const id = parseId(req.params.id)
    if (id === null) return sendError(res, 400, 'invalid_id')
    const mat = await findMaterialById(id)
    if (!mat) return sendError(res, 404, 'not_found')
    if (!mat.file_url || !mat.file_name) return sendError(res, 400, 'no_main_file')

    const idx = String(mat.file_url).lastIndexOf('/uploads/')
    if (idx === -1) return sendError(res, 400, 'invalid_file_path')
    const rel = String(mat.file_url).slice(idx + '/uploads/'.length)
    const safeRel = path.basename(rel)
    const filePath = path.join(uploadsDir, safeRel)
  if (!fs.existsSync(filePath)) return sendError(res, 404, 'file_not_found')
  try { await incrementDownloads(id) } catch {}

    // Let Express set proper Content-Disposition with original name
    return res.download(filePath, mat.file_name)
  } catch (e) {
    console.error(e)
    return sendError(res, 500, 'server_error')
  }
})

// Place 404 and error handlers at the very end so they don't shadow real routes
// Simple 404 for unknown API routes
app.use('/api', (_req, res) => {
  sendError(res, 404, 'not_found')
})

// Central error handler (keeps logs cleaner)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err, _req, res, _next) => {
  // Broken JSON, a body that is too large, a broken address: the request is wrong, not the server
  if (err?.status >= 400 && err.status < 500) return sendError(res, err.status, 'bad_request')
  console.error(err)
  sendError(res, 500, 'server_error')
})
