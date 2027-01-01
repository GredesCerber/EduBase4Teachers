// Record the README demo GIFs (docs/demo/demo-en.gif, demo-ru.gif and demo-kk.gif). Dev-only tool.
//
// Needs ffmpeg on PATH and Playwright installed outside the repository (it is not a project dependency):
//   npm install --prefix ../demo-tools playwright && npx --prefix ../demo-tools playwright install chromium
// Then, with ports 4000 and 5173 free:
//   node scripts/record-demo.mjs --playwright ../demo-tools        (or set PLAYWRIGHT_DIR)
// Options: --lang en|ru|kk (default: all), --keep (keep the temporary folder with the captured frames).
//
// Each language gets a temporary database and uploads folder; server/auth.db and server/uploads are not touched.
// The API runs with its default settings, whatever server/.env says, and the frontend is pointed at it whatever .env says.

/* global document, window */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const API = 'http://localhost:4000/api'
const WEB = 'http://localhost:5173'
const EMAIL = 'aigerim.demo@example.com'
const PASSWORD = 'demo1234' // public demo password from scripts/seed-demo.mjs
const SIZE = { width: 1280, height: 800 }
const SPEED = 1.6 // playback speed of the GIF relative to the recording

const argValue = (name) => {
  const i = process.argv.indexOf(name)
  return i > -1 ? process.argv[i + 1] : undefined
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Interface labels the script clicks, and the fictional content it types.
const TEXT = {
  en: {
    signIn: 'Log in', password: 'Password', materials: 'Materials', search: 'Search by title', subjectName: 'Algebra',
    subject: 'Subject', preview: 'Open', close: 'Close', forum: 'Forum', fieldTitle: 'Title', grade: 'Grade', type: 'Type',
    pickFile: 'Choose a file', thread: 'How do you run reflection at the end of a lesson?', other: 'RU', query: 'quadratic',
    shared: { title: 'Quadratic equations: practice sheet', description: 'Six problems to solve in class.', sheet: 'Quadratic equations', task: 'Solve the equations' },
    own: { title: 'Linear functions: exit ticket' },
  },
  ru: {
    signIn: 'Войти', password: 'Пароль', materials: 'Материалы', search: 'Поиск по названию', subjectName: 'Алгебра',
    subject: 'Предмет', preview: 'Открыть', close: 'Закрыть', forum: 'Форум', fieldTitle: 'Название', grade: 'Класс', type: 'Тип',
    pickFile: 'Выберите файл', thread: 'Как вы проводите рефлексию в конце урока?', other: 'EN', query: 'квадратн',
    shared: { title: 'Квадратные уравнения: карточка с задачами', description: 'Шесть задач для работы на уроке.', sheet: 'Квадратные уравнения', task: 'Решите уравнения' },
    own: { title: 'Линейная функция: выходной билет' },
  },
  kk: {
    signIn: 'Кіру', password: 'Құпиясөз', materials: 'Материалдар', search: 'Атауы бойынша іздеу', subjectName: 'Алгебра',
    subject: 'Пән', preview: 'Ашу', close: 'Жабу', forum: 'Форум', fieldTitle: 'Атауы', grade: 'Сынып', type: 'Түрі',
    pickFile: 'Файлды таңдаңыз', thread: 'Сабақ соңында рефлексияны қалай өткізесіз?', other: 'RU', query: 'квадрат',
    shared: { title: 'Квадрат теңдеулер: жаттығу парағы', description: 'Сыныпта шығаруға арналған алты есеп.', sheet: 'Квадрат теңдеулер', task: 'Теңдеулерді шешіңіз' },
    own: { title: 'Сызықтық функция: шығу билеті' },
  },
}

async function loadPlaywright() {
  const dir = argValue('--playwright') || process.env.PLAYWRIGHT_DIR
  try {
    if (!dir) return await import('playwright')
    const require = createRequire(path.resolve(dir, 'package.json'))
    const mod = await import(pathToFileURL(require.resolve('playwright')).href)
    return mod.default ?? mod
  } catch (e) {
    throw new Error(
      `Playwright cannot be imported (${e.code || e.message}).\n` +
      'Install it outside the repository and point the script at that folder:\n' +
      '  npm install --prefix ../demo-tools playwright\n' +
      '  npx --prefix ../demo-tools playwright install chromium\n' +
      '  node scripts/record-demo.mjs --playwright ../demo-tools   (or set PLAYWRIGHT_DIR)',
    )
  }
}

const portBusy = (port) => Promise.all(['127.0.0.1', '::1'].map((host) => new Promise((resolve) => {
  const socket = net.connect({ port, host })
  socket.once('connect', () => { socket.destroy(); resolve(true) })
  socket.once('error', () => resolve(false))
}))).then((r) => r.includes(true))

// Stop the API and Vite also when the script is interrupted and the finally blocks do not run
const children = new Set()
process.on('exit', () => children.forEach((child) => child.kill()))
process.on('SIGINT', () => process.exit(130))
process.on('SIGTERM', () => process.exit(143))

function start(args, options, logFile) {
  const log = fs.openSync(logFile, 'w')
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', log, log] })
  children.add(child)
  child.once('exit', () => children.delete(child))
  fs.closeSync(log) // the child keeps its own handle
  return child
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  const exited = new Promise((r) => child.once('exit', r))
  child.kill()
  await exited
}

async function waitFor(url, child) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`process for ${url} exited early`)
    try {
      if ((await fetch(url)).ok) return
    } catch { /* not up yet */ }
    await sleep(500)
  }
  throw new Error(`not reachable: ${url}`)
}

async function api(route, { token, json, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  if (json) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${route}`, { method: 'POST', headers, body: json ? JSON.stringify(json) : form })
  if (!res.ok) throw new Error(`POST ${route}: ${res.status} ${await res.text()}`)
  return res.json()
}

// A colleague's material with an image worksheet, so the demo has something to preview and save.
async function addSharedMaterial(browser, t, dir) {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 } })
  const equations = ['x² − 5x + 6 = 0', 'x² + 4x + 4 = 0', '2x² − 8 = 0', 'x² − x − 12 = 0', '3x² − 7x + 2 = 0', 'x² + 2x − 15 = 0']
  await page.setContent(`<body style="margin:0;padding:48px;font-family:Segoe UI,Arial,sans-serif;background:#fff;color:#17150f">
    <h1 style="margin:0;font-size:40px;color:#2647e8">${t.shared.sheet}</h1><p style="font-size:24px">${t.shared.task}:</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">${equations.map((e, i) =>
      `<div style="border:3px solid #17150f;border-radius:12px;padding:26px;font-size:28px">${i + 1}.&nbsp; ${e}</div>`).join('')}</div></body>`)
  const png = await page.screenshot()
  await page.close()
  fs.writeFileSync(path.join(dir, 'exit-ticket.png'), png) // the file the demo user uploads on camera

  const { token } = await api('/auth/login', { json: { email: 'ivan.demo@example.com', password: PASSWORD } })
  const form = new FormData()
  const fields = { title: t.shared.title, description: t.shared.description, subject: 'Алгебра', grade: '8', type: 'Раздаточные материалы' }
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  form.append('file', new Blob([png], { type: 'image/png' }), 'practice-sheet.png')
  await api('/materials', { token, form })
}

// Runs in the page: headless browsers draw no mouse pointer, so add a visible one.
function showCursor() {
  window.addEventListener('DOMContentLoaded', () => {
    const cursor = document.createElement('div')
    cursor.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M5 2l14 12h-8l-3 8z" fill="#111827" stroke="#fff" stroke-width="1.6"/></svg>'
    cursor.style.cssText = 'position:fixed;left:-50px;top:-50px;z-index:2147483647;pointer-events:none'
    document.documentElement.appendChild(cursor)
    window.addEventListener('mousemove', (e) => {
      cursor.style.left = `${e.clientX - 5}px`
      cursor.style.top = `${e.clientY - 2}px`
    }, true)
    window.addEventListener('mousedown', (e) => {
      const ring = document.createElement('div')
      ring.style.cssText = `position:fixed;left:${e.clientX - 18}px;top:${e.clientY - 18}px;width:36px;height:36px;border-radius:50%;background:rgba(38,71,232,.4);z-index:2147483646;pointer-events:none;transition:transform .35s,opacity .35s`
      document.documentElement.appendChild(ring)
      window.requestAnimationFrame(() => { ring.style.transform = 'scale(1.5)'; ring.style.opacity = '0' })
      setTimeout(() => ring.remove(), 400)
    }, true)
  })
}

async function scenario(page, t, uploadFile, skip) {
  let pointer = { x: SIZE.width / 2, y: SIZE.height / 2 }
  const glide = async (x, y) => {
    const from = pointer
    const steps = 14
    for (let i = 1; i <= steps; i++) {
      const k = (1 - Math.cos((Math.PI * i) / steps)) / 2
      await page.mouse.move(from.x + (x - from.x) * k, from.y + (y - from.y) * k)
      await sleep(22)
    }
    pointer = { x, y }
  }
  const hover = async (locator) => {
    await locator.waitFor()
    const box = await locator.boundingBox()
    await glide(box.x + Math.min(box.width / 2, 160), box.y + box.height / 2)
  }
  const click = async (locator, pause = 350) => {
    await hover(locator)
    await page.mouse.down()
    await sleep(70)
    await page.mouse.up()
    await sleep(pause)
  }
  const type = async (locator, text) => {
    await click(locator, 100)
    await locator.pressSequentially(text, { delay: 20 })
  }
  const choose = async (locator, value) => {
    await click(locator, 100)
    await locator.selectOption(value)
    await page.keyboard.press('Escape')
    await sleep(250)
  }
  const reveal = async (locator, top = 90) => {
    await locator.evaluate((el, offset) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' }), top)
    await sleep(700)
  }
  const header = page.locator('header')
  const field = (label) => page.locator('label').filter({ has: page.locator(`span:text-is("${label}")`) }).first()

  // Click, then cut the loading screen until the new content is there
  const open = async (locator, ready, pause = 500) => {
    await click(locator, 0)
    await skip(() => ready.waitFor())
    await sleep(pause)
  }

  // Sign in with the demo account
  await sleep(900)
  await open(header.getByRole('link', { name: t.signIn, exact: true }), page.getByLabel('Email'), 400)
  await type(page.getByLabel('Email'), EMAIL)
  await type(page.getByLabel(t.password, { exact: true }), PASSWORD)
  await open(page.locator('main form button.btn'), field(t.fieldTitle))

  // Catalogue: search, filter, details, preview, save to favorites
  const rows = page.locator('main article')
  await open(header.getByRole('link', { name: t.materials, exact: true }), rows.first(), 600)
  await type(page.getByLabel(t.search), t.query)
  await sleep(600)
  await click(page.getByRole('button', { name: t.subjectName, exact: true }), 700)
  const shared = rows.filter({ hasText: t.shared.title })
  await click(shared.getByRole('button', { name: t.shared.title }), 1100)
  await click(page.getByRole('dialog').getByRole('button', { name: t.preview, exact: true }), 1600)
  await click(page.getByRole('button', { name: t.close, exact: true }))
  await click(shared.locator('button[aria-pressed]'), 1100)

  // My materials: create a material with a file
  await click(header.locator('a[href="/account/my"]').first(), 700)
  await reveal(field(t.fieldTitle), 200)
  await type(field(t.fieldTitle).locator('input'), t.own.title)
  await choose(field(t.subject).locator('select'), 'Алгебра')
  await choose(field(t.grade).locator('select'), '8')
  await choose(field(t.type).locator('select'), 'Тесты')
  const pick = page.getByRole('button', { name: t.pickFile }).first()
  await reveal(pick, 280)
  const chooser = page.waitForEvent('filechooser')
  await click(pick)
  await (await chooser).setFiles(uploadFile)
  await sleep(700)
  const created = page.locator('main li').filter({ hasText: t.own.title })
  await click(page.locator('main form button.btn').last(), 0)
  await skip(() => created.waitFor()) // cut the upload
  await reveal(created, 150)
  await sleep(900)

  // Forum: open a thread and react
  const threadLink = page.getByRole('link').filter({ hasText: t.thread })
  await click(header.getByRole('link', { name: t.forum, exact: true }), 0)
  await skip(async () => {
    await threadLink.waitFor()
    await page.evaluate(() => window.scrollTo(0, 0))
  })
  await sleep(700)
  const post = page.locator('main li').nth(1)
  await open(threadLink, post)
  await click(post.getByRole('button', { name: /^👏/ }), 600)
  await click(post.getByRole('button', { name: /^🎉/ }), 900)

  // Switch the interface language
  await click(header.getByRole('button', { name: t.other, exact: true }), 2200)
}

// Capture the page as PNG frames with their timestamps (sharper than the built-in video recording).
async function record(page, dir, run) {
  const session = await page.context().newCDPSession(page)
  const frames = []
  let paused = false
  let skipped = 0 // time spent inside skip(), cut out of the result
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    if (paused) return
    const file = path.join(dir, `frame-${String(frames.length).padStart(5, '0')}.png`)
    fs.writeFileSync(file, Buffer.from(data, 'base64'))
    frames.push({ file, time: metadata.timestamp - skipped })
  })
  await session.send('Page.startScreencast', { format: 'png', maxWidth: SIZE.width, maxHeight: SIZE.height })
  const skip = async (step) => {
    paused = true
    const from = Date.now()
    await step()
    skipped += (Date.now() - from) / 1000
    paused = false
    await page.mouse.move(SIZE.width / 2 + 1, SIZE.height / 2) // force a fresh frame
  }
  await run(skip)
  const end = Date.now() / 1000 - skipped
  await session.send('Page.stopScreencast')

  const list = frames.map((f, i) => {
    const duration = Math.max((frames[i + 1]?.time ?? end) - f.time, 0.01)
    return `file '${path.basename(f.file)}'\nduration ${duration.toFixed(3)}`
  })
  list.push(`file '${path.basename(frames.at(-1).file)}'`)
  fs.writeFileSync(path.join(dir, 'frames.txt'), list.join('\n'))
}

function toGif(dir, gif) {
  fs.mkdirSync(path.dirname(gif), { recursive: true })
  const filter = `setpts=PTS/${SPEED},fps=11,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'frames.txt'), '-filter_complex', filter, '-loop', '0', gif], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error(r.error?.code === 'ENOENT' ? 'ffmpeg is not on PATH' : 'ffmpeg failed')
  console.log(`[demo] ${path.relative(REPO, gif)}: ${(fs.statSync(gif).size / 1024 / 1024).toFixed(2)} MB`)
}

async function recordLanguage(chromium, lang, dir) {
  const t = TEXT[lang]
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true })
  for (const port of [4000, 5173]) {
    if (await portBusy(port)) throw new Error(`Port ${port} is already in use by another process. Stop it and run again.`)
  }
  let server, vite, browser
  try {
    // A temporary database, and none of the developer's settings: a variable set here, even empty, wins over server/.env
    server = start([path.join(REPO, 'server', 'index.js')], {
      cwd: dir,
      env: { ...process.env, NODE_ENV: 'development', PORT: '4000', API_HOST: '', DB_PATH: path.join(dir, 'demo.db'), UPLOADS_DIR: path.join(dir, 'uploads'), JWT_SECRET: '', CORS_ORIGINS: '', ADMIN_EMAILS: '' },
    }, path.join(dir, 'api.log'))
    await waitFor(`${API}/health`, server)
    vite = start([path.join(REPO, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5173', '--strictPort'], {
      cwd: REPO,
      env: { ...process.env, VITE_API_BASE_URL: '/api', PORT: '4000' }, // wins over the value in .env
    }, path.join(dir, 'vite.log'))
    await waitFor(WEB, vite)
    const seed = spawnSync(process.execPath, [path.join(REPO, 'scripts', 'seed-demo.mjs'), '--lang', lang], { env: { ...process.env, API_URL: API }, encoding: 'utf8' })
    if (seed.status !== 0) throw new Error(`seed failed: ${seed.stderr}`)

    browser = await chromium.launch({ handleSIGINT: false, handleSIGTERM: false })
    await addSharedMaterial(browser, t, dir)
    const context = await browser.newContext({ viewport: SIZE, locale: { en: 'en-US', ru: 'ru-RU', kk: 'kk-KZ' }[lang] })
    await context.addInitScript((value) => { if (!localStorage.getItem('lang')) localStorage.setItem('lang', value) }, lang)
    await context.addInitScript(showCursor)
    const page = await context.newPage()
    page.on('pageerror', (e) => console.warn(`[demo] page error: ${e.message}`))
    const seen = new Set() // report each console error once
    page.on('console', (m) => {
      if (m.type() !== 'error' || seen.has(m.text())) return
      seen.add(m.text())
      console.warn(`[demo] console error at ${new URL(page.url()).pathname}: ${m.text()}`)
    })
    // Warm up Vite so the recording starts on a fully loaded page
    for (const route of ['/login', '/materials', '/account/my', '/experience/forum', '/']) {
      await page.goto(WEB + route, { waitUntil: 'networkidle' })
    }
    await record(page, dir, (skip) => scenario(page, t, path.join(dir, 'exit-ticket.png'), skip))
  } finally {
    await browser?.close()
    await stop(vite)
    await stop(server)
  }
  toGif(dir, path.join(REPO, 'docs', 'demo', `demo-${lang}.gif`))
}

async function main() {
  const lang = argValue('--lang')
  if (lang && !TEXT[lang]) throw new Error(`Unknown --lang "${lang}". Use: ${Object.keys(TEXT).join(', ')}`)
  const { chromium } = await loadPlaywright()
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'edubase-demo-'))
  try {
    for (const l of lang ? [lang] : Object.keys(TEXT)) await recordLanguage(chromium, l, path.join(work, l))
  } finally {
    if (process.argv.includes('--keep')) console.log(`[demo] temporary files: ${work}`)
    else fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  }
}

main().catch((e) => {
  console.error(`[demo] Failed: ${e.message}`)
  process.exit(1)
})
