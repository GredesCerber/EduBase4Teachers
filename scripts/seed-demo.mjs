// Fill a running local server with clearly fictional demo data (users, materials, forum).
// Usage: start the API (npm run dev:server), then `npm run seed:demo` (Russian content)
// or `npm run seed:demo -- --lang en` (English content).
// Target another API with API_URL=http://host:port/api. Demo password: demo1234.

const API = (process.env.API_URL || 'http://localhost:4000/api').replace(/\/+$/, '')
const PASSWORD = 'demo1234'

// Content language: `npm run seed:demo -- --lang en` (or SEED_LANG=en). Default: ru.
// Use a fresh database for each language (DB_PATH), so screenshots are not mixed.
const langArg = process.argv.find((a, i, all) => all[i - 1] === '--lang') || process.argv.find((a) => a.startsWith('--lang='))?.slice(7)
const LANG = (langArg || process.env.SEED_LANG || 'ru').toLowerCase()

// Subjects and types are canonical values (see shared/catalog.json); the UI shows them translated.
const DATA = {
  ru: {
    users: [
      { email: 'aigerim.demo@example.com', name: 'Айгерим С. (демо)' },
      { email: 'ivan.demo@example.com', name: 'Иван П. (демо)' },
      { email: 'dana.demo@example.com', name: 'Дана К. (демо)' },
    ],
    materials: [
      { by: 0, title: 'Квадратные уравнения: конспект урока', subject: 'Алгебра', grade: '8', type: 'Конспект', description: 'Разбор дискриминанта, теорема Виета, 12 задач с ответами.' },
      { by: 1, title: 'Законы Ньютона в примерах', subject: 'Физика', grade: '9', type: 'Презентация', description: 'Презентация на 20 слайдов с опытами и вопросами для обсуждения.' },
      { by: 2, title: 'СОР: Клетка и её строение', subject: 'Биология', grade: '7', type: 'СОР', description: 'Суммативное оценивание за раздел, два варианта, критерии и дескрипторы.' },
      { by: 0, title: 'Алгоритмы и блок-схемы', subject: 'Информатика', grade: '6', type: 'Планы уроков', description: 'Серия из трёх уроков: линейные, ветвящиеся и циклические алгоритмы.' },
      { by: 1, title: 'Present Simple vs Present Continuous', subject: 'Английский язык', grade: '5', type: 'Раздаточные материалы', description: 'Карточки с заданиями и ключи для проверки.' },
      { by: 2, title: 'Абай Кунанбаев: слова назидания', subject: 'Казахская литература', grade: '10', type: 'Методические рекомендации', description: 'Как организовать обсуждение текста в группах.' },
      { by: 0, title: 'Тест по теме «Площади фигур»', subject: 'Геометрия', grade: '8', type: 'Тесты', description: '20 вопросов с выбором ответа, время выполнения 25 минут.' },
      { by: 1, title: 'Периодическая система: КСП на четверть', subject: 'Химия', grade: '8', type: 'КСП', description: 'Краткосрочные планы на 8 уроков с целями обучения.' },
    ],
    threads: [
      {
        by: 1,
        title: 'Как вы проводите рефлексию в конце урока?',
        posts: [
          { by: 1, content: 'Коллеги, поделитесь приёмами рефлексии, которые занимают не больше 3 минут.' },
          { by: 0, content: '«Три предложения»: что узнал, что было трудно, что хочу спросить. Дети пишут на стикерах.' },
          { by: 2, content: 'Использую «светофор» — зелёный, жёлтый, красный. Быстро и сразу видно, кому нужна помощь.' },
        ],
      },
      {
        by: 2,
        title: 'Подборка онлайн-тренажёров по математике',
        posts: [{ by: 2, content: 'Собираю список бесплатных тренажёров для 5–9 классов. Что используете вы?' }],
      },
      {
        by: 0,
        title: 'Критерии оценивания для проектной работы',
        posts: [
          { by: 0, content: 'Ищу удобный шаблон критериев для групповых проектов по информатике.' },
          { by: 1, content: 'Делюсь своим: 4 критерия по 5 баллов, отдельно оцениваем презентацию.' },
        ],
      },
    ],
  },
  en: {
    users: [
      { email: 'aigerim.demo@example.com', name: 'Aigerim S. (demo)' },
      { email: 'ivan.demo@example.com', name: 'Ivan P. (demo)' },
      { email: 'dana.demo@example.com', name: 'Dana K. (demo)' },
    ],
    materials: [
      { by: 0, title: 'Quadratic equations: lesson notes', subject: 'Алгебра', grade: '8', type: 'Конспект', description: 'The discriminant, Vieta\'s theorem and 12 practice problems with answers.' },
      { by: 1, title: "Newton's laws through examples", subject: 'Физика', grade: '9', type: 'Презентация', description: 'A 20-slide presentation with experiments and discussion questions.' },
      { by: 2, title: 'Unit assessment: the cell and its structure', subject: 'Биология', grade: '7', type: 'СОР', description: 'Summative assessment for the unit: two versions, criteria and descriptors.' },
      { by: 0, title: 'Algorithms and flowcharts', subject: 'Информатика', grade: '6', type: 'Планы уроков', description: 'Three lessons: linear, branching and looping algorithms.' },
      { by: 1, title: 'Present Simple vs Present Continuous', subject: 'Английский язык', grade: '5', type: 'Раздаточные материалы', description: 'Task cards with answer keys.' },
      { by: 2, title: 'Abai Kunanbayev: the Book of Words', subject: 'Казахская литература', grade: '10', type: 'Методические рекомендации', description: 'How to run a group discussion of the text.' },
      { by: 0, title: 'Quiz: area of shapes', subject: 'Геометрия', grade: '8', type: 'Тесты', description: '20 multiple-choice questions, 25 minutes.' },
      { by: 1, title: 'The periodic table: lesson plans for the term', subject: 'Химия', grade: '8', type: 'КСП', description: 'Short-term plans for 8 lessons with learning objectives.' },
    ],
    threads: [
      {
        by: 1,
        title: 'How do you run reflection at the end of a lesson?',
        posts: [
          { by: 1, content: 'Colleagues, please share reflection techniques that take no more than 3 minutes.' },
          { by: 0, content: '"Three sentences": what I learned, what was hard, what I want to ask. Students write them on sticky notes.' },
          { by: 2, content: 'I use a "traffic light": green, yellow, red. It is quick and shows at once who needs help.' },
        ],
      },
      {
        by: 2,
        title: 'Online math practice tools: a collection',
        posts: [{ by: 2, content: 'I am putting together a list of free practice tools for grades 5-9. What do you use?' }],
      },
      {
        by: 0,
        title: 'Assessment criteria for project work',
        posts: [
          { by: 0, content: 'Looking for a handy criteria template for group projects in computer science.' },
          { by: 1, content: 'Here is mine: 4 criteria, 5 points each, and the presentation is graded separately.' },
        ],
      },
    ],
  },
}

if (!DATA[LANG]) {
  console.error(`[seed] Unknown --lang "${LANG}". Use: ${Object.keys(DATA).join(', ')}`)
  process.exit(1)
}
const { users, materials, threads } = DATA[LANG]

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

  const tokens = []
  for (const u of users) tokens.push(await signIn(u))
  console.log(`[seed] language: ${LANG}; users: ${users.length} (password: ${PASSWORD})`)

  const createdIds = []
  for (const [i, m] of materials.entries()) {
    const form = new FormData()
    for (const k of ['title', 'subject', 'grade', 'type', 'description']) form.append(k, m[k])
    form.append('file', demoPdf(`EduBase4Teachers demo material ${i + 1}`), `demo-material-${i + 1}.pdf`)
    const r = await call('POST', '/materials', { token: tokens[m.by], form })
    if (r.status !== 201) throw new Error(`Material "${m.title}": ${r.status} ${JSON.stringify(r.data)}`)
    createdIds.push(r.data.material.id)
  }
  console.log(`[seed] materials: ${createdIds.length}`)

  // Some views and favorites so sorting by popularity has something to show
  for (const [i, id] of createdIds.entries()) {
    for (let v = 0; v < (i * 7) % 23; v++) await call('POST', `/materials/${id}/view`)
    if (i % 2 === 0) await call('POST', `/materials/${id}/favorite`, { token: tokens[(i + 1) % tokens.length] })
  }

  for (const t of threads) {
    const r = await call('POST', '/forum/threads', { token: tokens[t.by], json: { title: t.title } })
    if (r.status !== 201) throw new Error(`Thread "${t.title}": ${r.status} ${JSON.stringify(r.data)}`)
    const threadId = r.data.thread.id
    for (const p of t.posts) {
      const form = new FormData()
      form.append('content', p.content)
      const pr = await call('POST', `/forum/threads/${threadId}/posts`, { token: tokens[p.by], form })
      const postId = pr.data?.postId
      if (postId) {
        await call('POST', `/forum/posts/${postId}/react`, { token: tokens[(p.by + 1) % tokens.length], json: { type: 'like' } })
        await call('POST', `/forum/posts/${postId}/react`, { token: tokens[(p.by + 2) % tokens.length], json: { type: 'emoji', emoji: '👍' } })
      }
    }
    await call('POST', `/forum/threads/${threadId}/like`, { token: tokens[(t.by + 1) % tokens.length] })
  }
  console.log(`[seed] forum threads: ${threads.length}`)
  console.log('[seed] Done. Sign in as', users[0].email, '/', PASSWORD)
}

main().catch((e) => {
  console.error('[seed] Failed:', e.message)
  process.exit(1)
})
