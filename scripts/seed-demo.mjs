// Fill a running local server with clearly fictional demo data (users, materials, forum).
// Usage: start the API (npm run dev:server), then `npm run seed:demo` (Russian content)
// or `npm run seed:demo -- --lang en` (English content).
// Target another API with API_URL=http://host:port/api. Demo password: demo1234.

import { readFileSync } from 'node:fs'

const API = (process.env.API_URL || 'http://localhost:4000/api').replace(/\/+$/, '')
const PASSWORD = 'demo1234'

// Content language: `npm run seed:demo -- --lang en` (or SEED_LANG=en). Default: ru.
// Use a fresh database for each language (DB_PATH), so screenshots are not mixed.
const langArg = process.argv.find((a, i, all) => all[i - 1] === '--lang') || process.argv.find((a) => a.startsWith('--lang='))?.slice(7)
const LANG = (langArg || process.env.SEED_LANG || 'ru').toLowerCase()

// The content is shared with the demo build (src/demo). Subjects and types are canonical values (see shared/catalog.json); the UI shows them translated.
const DEMO = JSON.parse(readFileSync(new URL('../shared/demo.json', import.meta.url), 'utf8'))
if (!(LANG in DEMO.users[0].name)) {
  console.error(`[seed] Unknown --lang "${LANG}". Use: ${Object.keys(DEMO.users[0].name).join(', ')}`)
  process.exit(1)
}

// A minimal valid one-page PDF with an ASCII caption.
function demoPdf(caption) {
  const text = caption.replace(/[()\\]/g, '')
  const stream = `BT /F1 18 Tf 72 720 Td (${text}) Tj ET`
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new Blob([out], { type: 'application/pdf' })
}

async function call(method, path, { token, json, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form
  }
  const res = await fetch(`${API}${path}`, { method, headers, body })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

async function signIn(u) {
  let r = await call('POST', '/auth/register', { json: { ...u, password: PASSWORD } })
  if (r.status === 409) r = await call('POST', '/auth/login', { json: { email: u.email, password: PASSWORD } })
  if (!r.data.token) throw new Error(`Cannot sign in ${u.email}: ${r.status} ${JSON.stringify(r.data)}`)
  return r.data.token
}

async function main() {
  const health = await call('GET', '/health').catch(() => null)
  if (!health || health.status !== 200) throw new Error(`API is not reachable at ${API}. Start it with: npm run dev:server`)

  const { users, materials, threads } = DEMO
  const tokens = []
  for (const u of users) tokens.push(await signIn({ email: u.email, name: u.name[LANG] }))
  console.log(`[seed] language: ${LANG}; users: ${users.length} (password: ${PASSWORD})`)

  // The oldest first. The server orders by whole seconds, so neighbours may change places
  for (const m of [...materials].sort((x, y) => y.daysAgo - x.daysAgo)) {
    const form = new FormData()
    for (const k of ['subject', 'grade', 'type']) form.append(k, m[k])
    for (const k of ['title', 'description']) form.append(k, m[k][LANG])
    form.append('file', demoPdf(`EduBase4Teachers demo: ${m.title.en}`), `${m.file.name[LANG]}.pdf`)
    const r = await call('POST', '/materials', { token: tokens[m.by], form })
    if (r.status !== 201) throw new Error(`Material "${m.title[LANG]}": ${r.status} ${JSON.stringify(r.data)}`)
    const id = r.data.material.id
    // Views, downloads and favorites, so that sorting by popularity has something to show
    const count = (times, path, method) => Promise.all(Array.from({ length: times }, () => fetch(`${API}/materials/${id}/${path}`, { method }).then((res) => res.arrayBuffer())))
    await count(m.views, 'view', 'POST')
    await count(m.downloads, 'download', 'GET')
    for (const by of m.savedBy) await call('POST', `/materials/${id}/favorite`, { token: tokens[by] })
  }
  console.log(`[seed] materials: ${materials.length}`)

  for (const t of [...threads].reverse()) {
    const r = await call('POST', '/forum/threads', { token: tokens[t.by], json: { title: t.title[LANG] } })
    if (r.status !== 201) throw new Error(`Thread "${t.title[LANG]}": ${r.status} ${JSON.stringify(r.data)}`)
    const threadId = r.data.thread.id
    for (const p of t.posts) {
      const form = new FormData()
      form.append('content', p.content[LANG])
      const pr = await call('POST', `/forum/threads/${threadId}/posts`, { token: tokens[p.by], form })
      if (pr.status !== 201) throw new Error(`Message in "${t.title[LANG]}": ${pr.status} ${JSON.stringify(pr.data)}`)
      for (const { by, ...json } of p.reactions) await call('POST', `/forum/posts/${pr.data.postId}/react`, { token: tokens[by], json })
    }
    for (const by of t.likedBy) await call('POST', `/forum/threads/${threadId}/like`, { token: tokens[by] })
  }
  console.log(`[seed] forum threads: ${threads.length}`)
  console.log('[seed] Done. Sign in as', users[0].email, '/', PASSWORD)
}

main().catch((e) => {
  console.error('[seed] Failed:', e.message)
  process.exit(1)
})
