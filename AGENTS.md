# EduBase4Teachers

A methodical online resource for teachers: a catalogue of teaching materials with search and file uploads, a forum, a news feed and a personal cabinet. Pet project being polished into a portfolio piece (hh, freelance).

## Run and test
- Install: `npm install` at the root (npm workspaces install `server/` too; `postinstall` runs `scripts/setup.mjs`, which copies `.env.example` -> `.env` and `server/.env.example` -> `server/.env` and creates `server/uploads/`).
- Run: `npm run dev:all` (Express API on http://localhost:4000, Vite on http://localhost:5173 with `/api` and `/uploads` proxied).
- Check: `npm run ci` = `npm run lint`, `npm run build` (`tsc --noEmit` + `vite build`), `npm test` (`test:server`: node:test + supertest on in-memory SQLite; `test:web`: Vitest). CI (`.github/workflows/ci.yml`) runs the same on ubuntu/Node 22 and windows/Node 26 plus a server boot check.
- Demo data: with the API running, `npm run seed:demo` (fictional users, password `demo1234`).
- Runtime: Node >= 22.12 (`engines`, `.nvmrc` = 22), tested on 22 and 26. npm 12 runs install scripts only for packages in `allowScripts` (package.json): `sqlite3`, `@tailwindcss/oxide`.

## Layout
- `src/` - React 19 + TypeScript frontend (pages in `src/pages/`, API client in `src/api/axios.ts`, auth in `src/auth/`).
- `server/` - Express 5 API: `app.js` (routes, exported `app` + `ready`), `index.js` (listen), `env.js` (loads `server/.env`), `config.js` (JWT/CORS/database path/address helpers), `db.js` (sqlite3, FTS5 search), `test/` (API tests), uploads in `server/uploads/`.
- `src/demo/` - the demo build without a server (`npm run build:demo`, entry `src/demo/main.tsx`): an in-browser API with the same answers as `server/app.js`. A change of an API answer or error code goes into both. Content: `shared/demo.json`, files `shared/demo-files/` (drawn by `scripts/make-demo-files.mjs`).
- `scripts/setup.mjs` - first-run setup (env files, uploads dir); `scripts/seed-demo.mjs` - demo data via the API.
- `docs/screenshots/en|ru|kk/`, `docs/demo/`, `docs/readme/` - README screenshots, GIFs, banners and phone pictures per language (demo data).
- `shared/catalog.json` - subjects and material types (canonical RU values + EN and KK labels), used by server and client.
- `.github/workflows/ci.yml` - CI.

## Conventions
- UI languages: English, Russian and Kazakh (EN | RU | KZ switch; the code of Kazakh is `kk`). All UI text lives in `src/i18n/dict/<area>.ts` (`ru`, `en`, `kk`, same keys); subjects/types in `shared/catalog.json`. API errors return a `code` the client translates.
- Code comments and commits: English, Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- Docs: `README.md` (English), `README.ru.md` (Russian) and the shorter `README.kk.md` (Kazakh) with a language switch at the top.
- Work on a branch and open a PR; do not push straight to `main`.

## Approval in this project
- Deploying a demo, changing repository visibility or settings beyond description/topics: only after the user's explicit "да".
- Never read or print `.env` / `server/.env` (JWT secret). `.env.example` files are the documented templates.

## More
- Current state and next steps: `docs/STATUS.md`.
- Logs, clean-clone checks and screenshot drafts stay outside the repository, in the work folder.
