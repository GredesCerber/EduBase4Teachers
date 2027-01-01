<p align="right"><b>English</b> | <a href="README.ru.md">Русский</a></p>

# EduBase4Teachers

[![CI](https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml/badge.svg)](https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A website where school teachers in Kazakhstan share lesson materials and find each other's. It has full-text search and filters, favorites, and a forum to discuss teaching practice. The interface is bilingual: English and Russian, switched with EN | RU in the header.

**[Try the demo in your browser](https://gredescerber.github.io/EduBase4Teachers/)**: no installation, made-up data.

![Demo: a teacher signs in, searches and filters materials, previews and saves one, uploads a new one, reacts in a forum thread and switches the interface to Russian](docs/demo/demo-en.gif)

*Sign-in, search, preview, upload, forum and language switch in under 30 seconds (fictional demo data).*

![Materials catalogue](docs/screenshots/en/materials.png)

## Features

- **Accounts:** registration and sign-in with JWT, profile and password change, admin role given on the server.
- **Materials catalogue:** full-text search (SQLite FTS5, relevance ranking), filters by subject, grade and material type, sorting by date or popularity, pagination.
- **Uploads:** several files per material (main and extra files), upload progress, download with the original file name, image and PDF preview.
- **Favorites and counters:** server-side favorites, view and download counters.
- **Personal cabinet:** "My materials" with create, edit and delete; saved materials; settings.
- **Forum:** threads, posts with file attachments, thread likes and emoji reactions. Authors delete their own messages, administrators any message or thread.
- **News:** a feed of education news parsed from inform.kz. The source may block automated requests; the page then says so.
- **Admin:** moderation of all materials.
- **Two languages:** every screen is in English and Russian. The choice is saved in the browser; the first visit follows the browser language. Server errors come as codes and are translated on the client; dates and numbers follow the language. User content is shown as written.

## Screenshots

| Home | My materials: upload form |
|---|---|
| ![Home](docs/screenshots/en/home.png) | ![Upload form](docs/screenshots/en/my-materials.png) |
| **Forum** | **Forum thread** |
| ![Forum](docs/screenshots/en/forum.png) | ![Thread](docs/screenshots/en/forum-thread.png) |

The screenshots show fictional demo data from `npm run seed:demo -- --lang en`. Russian screenshots are in [`docs/screenshots/ru/`](docs/screenshots/ru/).

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios |
| Backend | Node.js, Express 5, SQLite (`sqlite3`, FTS5), JWT (`jsonwebtoken`), bcrypt, Multer, parse5 + css-select |
| Quality | ESLint 9 (typescript-eslint, react-hooks), `node:test` + Supertest (API), Vitest + Testing Library (UI), GitHub Actions on Ubuntu and Windows |

## Architecture

```
Browser ── React SPA (Vite, :5173)
              │  /api/*, /uploads/*  (Vite dev proxy)
              ▼
         Express API (:4000) ── SQLite file (server/auth.db, FTS5 index)
              │                └─ uploaded files (server/uploads/)
              └─ news parser ── inform.kz
```

- `src/`: the SPA. Pages are in `src/pages/`, the API client in `src/api/axios.ts`, the auth context in `src/auth/`, translations in `src/i18n/` (one dictionary per area in `src/i18n/dict/`).
- `shared/catalog.json`: subjects and material types with their English labels, used by both the server (validation) and the client (labels).
- `server/app.js`: the Express app (routes, upload rules, security headers). `server/index.js` starts it; `server/db.js` holds the schema and queries.
- `server/test/`: API tests on an in-memory database. `src/**/*.test.tsx`: UI tests.

## Quick start (Windows, macOS, Linux)

Requirements: [Node.js](https://nodejs.org/) 22.12 or newer (tested on 22 and 26; the frontend tests need 22.22.2 or newer) and Git. No database server is needed.

```bash
git clone https://github.com/GredesCerber/EduBase4Teachers.git
cd EduBase4Teachers
npm install
npm run dev:all
```

Open http://localhost:5173. `npm install` also creates `.env` and `server/.env` from the example files, and the uploads folder.

Optional demo data (five fictional teachers, 18 materials, four forum threads; the content is in `shared/demo.json`). While the API is running, run in a second terminal:

```bash
npm run seed:demo              # Russian demo content
npm run seed:demo -- --lang en # English demo content
```

Use one of them per database. Then sign in as `aigerim.demo@example.com` with the password `demo1234`.

## Demo in the browser

`npm run build:demo` builds the same site without a server, for GitHub Pages: the API is replaced by one that runs in the browser (`src/demo/`) over made-up teachers, materials and forum threads. Search, filters, preview, downloads, favorites, uploads, the forum and the language switch work; whatever a visitor does stays in their browser (IndexedDB) until "Start over". The made-up content exists in both languages, so in the demo the language switch translates it too. A bar at the top says that it is a demo and signs in as a demo teacher with one click. There is no administrator in it, and its news are made up.

`npm run preview:demo` opens the result at http://localhost:4173/EduBase4Teachers/. The workflow `.github/workflows/pages.yml` publishes it at https://gredescerber.github.io/EduBase4Teachers/ and runs only when started by hand. The ordinary build contains nothing of the demo; CI checks that.

## Scripts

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
| `npm run seed:demo` | fill a running local API with demo data (`-- --lang en` for English content) |
| `node scripts/record-demo.mjs` | re-record the demo GIFs in `docs/demo/` (needs ffmpeg and Playwright installed outside the repo; see the script header) |

## Configuration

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

### Admin rights

Register the account in the app, then give it the rights on the computer where the server runs:

```bash
npm run admin -- grant teacher@example.com        # shows the account, changes nothing
npm run admin -- grant teacher@example.com --yes
```

E-mail addresses are not verified, so check that the account belongs to the right person. The command uses the same database as the server, including `DB_PATH` from `server/.env`; if you set `DB_PATH` in the shell for the server, set it for this command too. `ADMIN_EMAILS` from earlier versions is ignored; accounts that are already admins stay admins.

### Frontend

`VITE_API_BASE_URL` in `.env` is the address of the API. By default it is not set: the client uses `/api` on the address of the page, and Vite passes the requests on to the API (`npm run dev`, `npm run preview`).

If your `.env` was created by an earlier version, it contains `VITE_API_BASE_URL=http://localhost:4000/api`. `npm run dev` keeps working with it, but `npm run preview` is blocked by CORS. To use the preview, delete that line and run `npm run build` again. `npm install` never changes an existing `.env`.

## Security

- The API and the Vite dev server accept connections only from this computer (for the API, `API_HOST` changes it). The dev server does not serve the API folder, databases or environment files. To show the app to someone, use `npm run tunnel` or deploy the build.
- Passwords are hashed with bcrypt. Tokens are signed JWTs; admin rights are given only by a command on the server and are checked against the database on every privileged action.
- CORS allows only the configured origins.
- Uploads are limited by MIME type and size. Files are served with `X-Content-Type-Options: nosniff`; anything other than images and PDF is sent as a download.

## API overview

All routes are under `/api`. Authenticated routes need `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `POST /auth/change-password` |
| Materials | `GET /materials` (search and filters), `POST /materials` (multipart), `PUT`/`DELETE /materials/:id`, `GET /materials/mine`, `GET /materials/favorites`, `POST`/`DELETE /materials/:id/favorite`, file management under `/materials/:id/files` and `/files/:id` |
| Forum | `GET`/`POST /forum/threads`, `GET /forum/threads/:id` (the latest 100 messages; `?before=<message id>` for earlier ones), `POST /forum/threads/:id/posts`, `POST /forum/threads/:id/like`, `POST /forum/posts/:id/react`, `DELETE /forum/posts/:id` (author or admin), `DELETE /forum/threads/:id` (admin) |
| Other | `GET /health`, `GET /stats`, `GET /news/inform` |

## Tests and CI

```bash
npm test
```

- API: 111 tests with `node:test` and Supertest against an in-memory SQLite database (auth, materials, uploads, permissions, favorites, forum, security rules). The news source is mocked, so tests need no network.
- UI: Vitest and Testing Library (sign-in flow and logout on an expired token, materials list states, date formatting).
- GitHub Actions runs lint, build, both test suites and a server start check on Ubuntu (Node 22) and Windows (Node 26).

## License

[MIT](LICENSE)
