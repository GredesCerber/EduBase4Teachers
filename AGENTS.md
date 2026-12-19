# EduBase4Teachers

A methodical online resource for teachers: a catalogue of teaching materials with search and file uploads, a forum, a news feed and a personal cabinet. Pet project being polished into a portfolio piece (hh, freelance).

## Run and test
- Install: `npm install` at the root (npm workspaces install `server/` too; `postinstall` runs `scripts/setup.mjs`, which copies `.env.example` -> `.env` and `server/.env.example` -> `server/.env` and creates `server/uploads/`).
- Run: `npm run dev:all` (Express API on http://localhost:4000, Vite on http://localhost:5173 with `/api` and `/uploads` proxied).
- Check: `npm run lint`, `npm run build` (runs `tsc --noEmit` + `vite build`). Tests and CI: see `docs/STATUS.md` (being added).
- Runtime: Node 22 LTS is known to work. Node 26 + npm 12 blocks install scripts by default, so the native `sqlite3` module is not built and the server fails to start (see Gotchas in `docs/STATUS.md`). A portable Node 22 is in `C:\dev\node22\node-v22.24.0-win-x64`.

## Layout
- `src/` - React 19 + TypeScript frontend (pages in `src/pages/`, API client in `src/api/axios.ts`, auth in `src/auth/`).
- `server/` - Express 5 API in one file `server/index.js`, SQLite access in `server/db.js` (sqlite3, FTS5 search), uploads in `server/uploads/`.
- `scripts/setup.mjs` - first-run setup (env files, uploads dir).
- `.github/workflows/ci.yml` - CI (lint + build).

## Conventions
- UI language: Russian. Code comments and commits: English, Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- Docs: `README.md` (English) and `README.ru.md` (Russian) with a language switch at the top.
- Work on a branch and open a PR; do not push straight to `main`.

## Approval in this project
- Deploying a demo, changing repository visibility or settings beyond description/topics: only after the user's explicit "да".
- Never read or print `.env` / `server/.env` (JWT secret). `.env.example` files are the documented templates.

## More
- Current state and next steps: `docs/STATUS.md`.
- Work folder (logs, clean-clone checks, screenshots drafts): `C:\dev\work\EduBase4Teachers\`.
