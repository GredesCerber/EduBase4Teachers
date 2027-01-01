<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/banner-en.png" alt="EduBase4Teachers: lesson materials that teachers share with each other" width="100%"></a></p>

<p align="center"><b>English</b> · <a href="README.ru.md">Русский</a> · <a href="README.kk.md">Қазақша</a></p>

<p align="center">A website where school teachers in Kazakhstan share lesson materials,<br>find each other's and discuss teaching practice. In English, Russian and Kazakh.</p>

<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/open-demo-en.png" alt="Open the live demo" height="50"></a><br><sub>Runs in your browser: nothing to install, no registration, made-up data</sub></p>

<p align="center">
<a href="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml"><img src="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

## What it does

<table>
<tr>
<td width="50%" valign="top"><b>Finds a material in seconds</b><br>Full-text search ranked by relevance, filters by subject, grade and type. They live in the address, so a link keeps them.</td>
<td width="50%" valign="top"><b>Opens files on the page</b><br>PDFs and pictures open without downloading. Several files per material, with upload progress.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Draws the covers itself</b><br>Each of the 27 subjects has its own cover, so the catalogue looks like a shelf of textbooks without a single uploaded picture.</td>
<td width="50%" valign="top"><b>Keeps a personal cabinet</b><br>Own materials with editing, a saved list, profile and password. Administrators moderate everything.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Has a forum</b><br>Threads, attachments, likes and emoji reactions; authors delete their own messages.</td>
<td width="50%" valign="top"><b>Speaks three languages</b><br>Every screen, subject and server error is in English, Russian and Kazakh. The first visit follows the browser.</td>
</tr>
</table>

## How it looks

![A teacher signs in, searches and filters materials, previews and saves one, uploads a new one, reacts in a forum thread and switches the language](docs/demo/demo-en.gif)

<p align="center"><sub>Sign-in, search, preview, upload, forum and language switch in under 30 seconds</sub></p>

![Materials catalogue](docs/screenshots/en/materials.png)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/en/my-materials.png" alt="My materials: the upload form draws the cover as you fill it in"><br><sub>My materials: the upload form draws the cover as you fill it in</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/en/forum-thread.png" alt="A forum thread with reactions"><br><sub>A forum thread with reactions</sub></td>
</tr>
</table>

![Home page, catalogue and a forum thread on a phone](docs/readme/phone-en.png)

<sub>The people and materials in the pictures are made up.</sub>

## Worth a look in the code

- **The demo is the same site without a server.** [`src/demo/`](src/demo/) answers the requests of the real frontend in the browser: search, sign-in, uploads, several tabs at once. CI checks that none of it gets into the ordinary build.
- **Errors are codes, not phrases.** The server answers with a code, and the client says it in the language of the reader.
- **No untranslated text.** The tests fail if a key is missing in a language or if Russian text is written straight into a component.
- **Careful with files and rights.** Uploads are checked by type and size, anything but pictures and PDF is only downloaded, and administrator rights are given by a command on the server and checked against the database.
- **More than 300 automated tests** of the API and the interface, run on Ubuntu and Windows.

## How it is built

```mermaid
flowchart LR
  browser["Browser<br>React 19, TypeScript"] -->|"/api, /uploads"| api["API<br>Express 5"]
  api --> db[("Database<br>SQLite, FTS5")]
  api --> files["Uploaded files<br>server/uploads"]
  api --> news["News<br>inform.kz"]
  browser -.->|"demo build"| demo["API in the browser<br>src/demo, IndexedDB"]
```

<table>
<tr><td><b>Frontend</b></td><td>React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios</td></tr>
<tr><td><b>Backend</b></td><td>Node.js, Express 5, SQLite (<code>sqlite3</code>, FTS5), JWT, bcrypt, Multer, parse5</td></tr>
<tr><td><b>Quality</b></td><td>ESLint 9, <code>node:test</code> + Supertest, Vitest + Testing Library, GitHub Actions (on Ubuntu and Windows)</td></tr>
</table>

## Run it

You need [Node.js](https://nodejs.org/) 22.12 or newer and Git; there is no database server to install.

```bash
git clone https://github.com/GredesCerber/EduBase4Teachers.git
cd EduBase4Teachers
npm install
npm run dev:all
```

Open http://localhost:5173. To fill the site with made-up teachers and materials, run in a second terminal:

```bash
npm run seed:demo -- --lang en
```

Then sign in as `aigerim.demo@example.com` with the password `demo1234`. The content can also be Russian (`ru`, the default) or Kazakh (`kk`); use one language per database.

## Details

<details>
<summary><b>Commands</b></summary>
<br>

| Command | What it does |
|---|---|
| `npm run dev:all` | API with auto-restart and the Vite dev server together |
| `npm run dev:server` / `npm run dev` | API only / frontend only |
| `npm run build` | type check and production build of the frontend (`dist/`) |
| `npm run admin -- list` | show admins; `grant <email> --yes` / `revoke <email> --yes` change the rights of an existing account |
| `npm run tunnel` | show the app through [ngrok](https://ngrok.com/): builds it and publishes the build with the API, never the dev server; needs a real `JWT_SECRET` |
| `npm run lint` | ESLint for the frontend, server and scripts |
| `npm test` | all tests: `test:server` (API) and `test:web` (UI) |
| `npm run ci` | lint, build and tests, as in CI |
| `npm run seed:demo` | fill a running local API with demo data (`-- --lang en`, `ru` or `kk`) |
| `node scripts/record-demo.mjs` | re-record the demo GIFs in `docs/demo/` (needs ffmpeg and Playwright installed outside the repo; see the script header) |

</details>

<details>
<summary><b>Settings</b></summary>
<br>

Server settings live in `server/.env` (template: `server/.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `API_HOST` | `127.0.0.1` | address the API listens on: only this computer by default. Set `0.0.0.0` to accept connections from the network (another device, a container, a hosting platform) |
| `JWT_SECRET` | random, made by `npm install` | secret for signing tokens. At least 32 characters. A missing, short or placeholder value is replaced with a random one at each start (everyone signs in again); with `NODE_ENV=production` the server refuses to start |
| `DB_PATH` | `server/auth.db` | SQLite file (a relative path starts in `server/`); `:memory:` for an in-memory database. See the note below if you already had it in `server/.env` |
| `UPLOADS_DIR` | `server/uploads` | where uploaded files are stored |
| `CORS_ORIGINS` | `http://localhost:5173`, `http://127.0.0.1:5173` | comma-separated origins allowed to call the API from a browser |

A variable set in the shell wins over `server/.env`. Earlier versions ignored `DB_PATH` in `server/.env` and kept the data in `server/auth.db`. If you had that line, stop the server and move `auth.db` to the new place (with `auth.db-wal` and `auth.db-shm`, if they exist), or delete the line; otherwise the app starts with an empty database (the server prints a notice when it creates one).

To generate a secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

**Frontend.** `VITE_API_BASE_URL` in `.env` is the address of the API. By default it is not set: the client uses `/api` on the address of the page, and Vite passes the requests on to the API (`npm run dev`, `npm run preview`).

If your `.env` was created by an earlier version, it contains `VITE_API_BASE_URL=http://localhost:4000/api`. `npm run dev` keeps working with it, but `npm run preview` is blocked by CORS. To use the preview, delete that line and run `npm run build` again. `npm install` never changes an existing `.env`.

</details>

<details>
<summary><b>Administrator rights</b></summary>
<br>

Register the account in the app, then give it the rights on the computer where the server runs:

```bash
npm run admin -- grant teacher@example.com        # shows the account, changes nothing
npm run admin -- grant teacher@example.com --yes
```

E-mail addresses are not verified, so check that the account belongs to the right person. The command uses the same database as the server, including `DB_PATH` from `server/.env`; if you set `DB_PATH` in the shell for the server, set it for this command too. `ADMIN_EMAILS` from earlier versions is ignored; accounts that are already admins stay admins.

</details>

<details>
<summary><b>Where things are</b></summary>
<br>

- `src/`: the SPA. Pages are in `src/pages/`, the API client in `src/api/axios.ts`, the auth context in `src/auth/`, translations in `src/i18n/` (one dictionary per area in `src/i18n/dict/`).
- `shared/catalog.json`: subjects and material types with their English and Kazakh labels, used by both the server (validation) and the client (labels).
- `server/app.js`: the Express app (routes, upload rules, security headers). `server/index.js` starts it; `server/db.js` holds the schema and queries.
- `server/test/`: API tests on an in-memory database. `src/**/*.test.tsx`: UI tests.

</details>

<details>
<summary><b>Demo without a server</b></summary>
<br>

`npm run build:demo` builds the same site without a server, for GitHub Pages: the API is replaced by one that runs in the browser (`src/demo/`) over made-up teachers, materials and forum threads. Search, filters, preview, downloads, favorites, uploads, the forum and the language switch work; whatever a visitor does stays in their browser (IndexedDB) until "Start over". The made-up content exists in all three languages, so in the demo the language switch translates it too. A bar at the top says that it is a demo and signs in as a demo teacher with one click. There is no administrator in it, and its news are made up.

`npm run preview:demo` opens the result at http://localhost:4173/EduBase4Teachers/. The workflow `.github/workflows/pages.yml` publishes it at https://gredescerber.github.io/EduBase4Teachers/ and runs only when started by hand. The ordinary build contains nothing of the demo; CI checks that.

</details>

<details>
<summary><b>Security</b></summary>
<br>

- The API and the Vite dev server accept connections only from this computer (for the API, `API_HOST` changes it). The dev server does not serve the API folder, databases or environment files. To show the app to someone, use `npm run tunnel` or deploy the build.
- Passwords are hashed with bcrypt. Tokens are signed JWTs; admin rights are given only by a command on the server and are checked against the database on every privileged action.
- CORS allows only the configured origins.
- Uploads are limited by MIME type and size. Files are served with `X-Content-Type-Options: nosniff`; anything other than images and PDF is sent as a download.

</details>

<details>
<summary><b>API routes</b></summary>
<br>

All routes are under `/api`. Authenticated routes need `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `POST /auth/change-password` |
| Materials | `GET /materials` (search and filters), `POST /materials` (multipart), `PUT`/`DELETE /materials/:id`, `GET /materials/mine`, `GET /materials/favorites`, `POST`/`DELETE /materials/:id/favorite`, file management under `/materials/:id/files` and `/files/:id` |
| Forum | `GET`/`POST /forum/threads`, `GET /forum/threads/:id` (the latest 100 messages; `?before=<message id>` for earlier ones), `POST /forum/threads/:id/posts`, `POST /forum/threads/:id/like`, `POST /forum/posts/:id/react`, `DELETE /forum/posts/:id` (author or admin), `DELETE /forum/threads/:id` (admin) |
| Other | `GET /health`, `GET /stats`, `GET /news/inform` |

</details>

<details>
<summary><b>Tests</b></summary>
<br>

`npm test` runs everything; `npm run ci` adds lint and the build, as GitHub Actions does on Ubuntu (Node 22) and Windows (Node 26). The frontend tests need Node 22.22.2+, 24.15+ or 26+.

- **API:** `node:test` and Supertest against an in-memory SQLite database: sign-in, materials, uploads, permissions, saved materials, forum, security rules. The news source is replaced, so no network is needed.
- **Interface:** Vitest and Testing Library: pages, forms, keyboard, translations, the demo.

</details>

## License

[MIT](LICENSE)
