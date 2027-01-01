// Draws the files of the demo materials (shared/demo-files/<lang>/NN.pdf|png) from shared/demo.json
// and writes their sizes back. Run it after changing the materials there; the result is committed.
// Needs Playwright with Chromium, outside the project like record-demo.mjs:
//   node scripts/make-demo-files.mjs --playwright ../demo-tools        (or set PLAYWRIGHT_DIR)
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA = path.join(ROOT, 'shared/demo.json')
const OUT = path.join(ROOT, 'shared/demo-files')
const dirArg = process.argv.indexOf('--playwright')
const dir = dirArg > -1 ? process.argv[dirArg + 1] : process.env.PLAYWRIGHT_DIR
const { chromium } = createRequire(dir ? path.resolve(dir, 'package.json') : import.meta.url)('playwright')

const demo = JSON.parse(fs.readFileSync(DATA, 'utf8'))
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/catalog.json'), 'utf8'))
const NOTE = { ru: 'Выдуманный материал для демонстрации EduBase4Teachers', en: 'A made-up material for the EduBase4Teachers demo', kk: 'EduBase4Teachers демосына арналған ойдан шығарылған материал' }
const GRADE = { ru: (g) => `${g} класс`, en: (g) => `Grade ${g}`, kk: (g) => `${g}-сынып` }

const fonts = path.join(ROOT, 'node_modules/@fontsource-variable/geologica/files')
const faces = [['latin', 'U+0000-024F,U+2000-22FF'], ['cyrillic', 'U+0400-045F,U+0490-0491,U+04B0-04B1'], ['cyrillic-ext', 'U+0460-048F,U+0492-04AF,U+04B2-052F']]
  .map(([set, range]) => {
    const data = fs.readFileSync(path.join(fonts, `geologica-${set}-wght-normal.woff2`)).toString('base64')
    return `@font-face{font-family:G;font-weight:100 900;src:url(data:font/woff2;base64,${data});unicode-range:${range}}`
  })
  .join('')
const LANGS = Object.keys(NOTE)
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function sheet(m, lang) {
  const subject = catalog.subjects.find((s) => s.value === m.subject)
  return `<!doctype html><meta charset="utf-8"><style>${faces}
    @page{size:A4;margin:0}*{box-sizing:border-box;margin:0}
    body{font:400 21px/1.5 G,sans-serif;color:#17150f;width:794px;height:1122px;padding:72px 76px;display:flex;flex-direction:column;background:#fff;-webkit-print-color-adjust:exact}
    .top{font-weight:600;font-size:18px;border-bottom:3px solid #17150f;padding-bottom:14px;display:flex;justify-content:space-between}
    h1{font-size:46px;line-height:1.1;letter-spacing:-.03em;font-weight:800;margin:44px 0 40px;text-wrap:balance}
    p{margin-bottom:26px;white-space:pre-wrap}.foot{margin:auto 0 0;font-size:14px;color:#5d5849}
  </style><div class="top"><span>${esc(lang === 'ru' ? subject.value : subject[lang])}</span><span>${GRADE[lang](m.grade)}</span></div>
  <h1>${esc(m.title[lang])}</h1>${m.sheet[lang].map((l) => `<p>${esc(l)}</p>`).join('')}<p class="foot">${NOTE[lang]}</p>`
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 794, height: 1122 } })
fs.rmSync(OUT, { recursive: true, force: true })
let total = 0
for (const lang of LANGS) {
  fs.mkdirSync(path.join(OUT, lang), { recursive: true })
  for (const [i, m] of demo.materials.entries()) {
    await page.setContent(sheet(m, lang))
    await page.evaluate('document.fonts.ready')
    const name = `${String(i + 1).padStart(2, '0')}.${m.file.ext}`
    const bytes = m.file.ext === 'pdf' ? await page.pdf({ preferCSSPageSize: true, printBackground: true }) : await page.screenshot()
    fs.writeFileSync(path.join(OUT, lang, name), bytes)
    m.file.size = { ...m.file.size, [lang]: bytes.length }
    total += bytes.length
  }
}
await browser.close()
fs.writeFileSync(DATA, JSON.stringify(demo, null, 2) + '\n')
console.log(`[demo files] ${demo.materials.length * LANGS.length} files, ${Math.round(total / 1024)} KB`)
