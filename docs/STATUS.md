# Status

Updated: 2026-12-19, Claude

## Goal
Bring the old pet project to portfolio level for hh and freelance (user's decision, 2026-12-19). "Done" means:
- the project starts on a clean Windows machine by following the README;
- `README.md` (English) and `README.ru.md` (Russian) with a language switch, screenshots, features, stack, quick start;
- repository description and topics on GitHub;
- basic tests and CI on GitHub Actions;
- obvious bugs found in the audit are fixed.
A demo deploy happens only after a separate "да" from the user.

## Plan (draft, waiting for the user's approval)

**In scope:** clean-machine install, bug and security fixes found in the audit, API tests + a few frontend tests, CI, bilingual README with screenshots, repo description/topics.
**Out of scope:** demo deploy, moving the server to TypeScript, redesign, content for stub pages (Конспекты, Презентации, Программы, Лучшие практики), bringing back Kazakh i18n, major dependency upgrades (Vite 5 -> 6/7, etc.).

Each step is its own branch and PR into `main`.

1. **Clean install on any current Node.** `engines: ">=22"`, `.nvmrc` 22; commit the npm 12 install-script approval for `sqlite3`, `esbuild`, `@tailwindcss/oxide` so install works on Node 26 too. Verify on fresh clones with Node 22 and Node 26. If the approval does not work on a fresh Node 26 clone, fall back to the built-in `node:sqlite` (db.js is already a promise-wrapped boundary). Delete the duplicate `server/package-lock.json`. `npm audit fix` without breaking upgrades (CI is not gated on audit).
2. **Backend, part A: testable app + test harness.** Export `app` separately from `listen`; awaitable `initDb`; `DB_PATH=:memory:` and uploads dir from env; API tests with `node:test` + `supertest` that pin the current behaviour (auth, materials CRUD + upload, favorites, forum, permissions; news scraper mocked, no network). First CI: Node 22 on ubuntu + Node 26 on windows: install, lint, build, API tests, server boot smoke test.
3. **Backend, part B: fixes, each with a test.** No `dev-secret` JWT fallback in production; CORS allowlist from env; `nosniff` (and `attachment` for non-previewable types) on `/uploads`; 404 instead of 500 when posting to a missing thread; same password rule on register and change-password; admin rights re-read from the DB, not trusted from an old token.
4. **Frontend fixes, cleanup, frontend tests.** Error handling on Materials and Forum (catch + message, ignore stale responses); axios 401 interceptor that logs out; AuthContext fixes; Settings updates the user in context; remove dead code (`src/utils/storage.ts`, `AccountLatest.tsx`, `Contacts.tsx`, unused API helpers, empty `tailwind.config.js`, scaffold `.github/copilot-instructions.md`, broken VS Code tasks); stub pages marked "coming soon"; make `npm run lint` really lint (drop `--ext`) and fix what it finds. A few Vitest + Testing Library tests (auth flow, materials list states) added to CI.
5. **README and GitHub presentation.** Demo seed script with clearly fake data (materials, forum, cached news) for screenshots; 4-5 screenshots in `docs/screenshots/`; `README.md` (EN) and `README.ru.md` (RU) with the language switch, features, stack, architecture sketch, Windows quick start, scripts, env vars, API overview, tests; a LICENSE file (MIT, if the user agrees); description and topics with `gh repo edit`.

**Deferred (not obvious bugs, or need the deploy):** relative `file_url` instead of host-based absolute URLs (a data change, goes with a deploy), race-safe favorite/like toggles, lowercase email on profile update, cleanup of uploaded files when material creation fails, rate limiting.

**Risks**
- Native `sqlite3` on new Node/npm versions (the clean-machine goal depends on it).
- The news feed scrapes inform.kz live: tests must mock it, and the screenshot may depend on the site being up.
- The server is one 1250-line file; tests pinning current behaviour come first (step 2), fixes after (step 3).
- Making lint real may surface many errors; fix them in step 4, budgeted.
- Screenshots need realistic but fake content (no real people's data).

## In progress
- Handoff files and plan - branch `docs/handoff-and-plan` (not pushed yet), Claude.

## Done recently
- 2026-12-19 Audit: fresh clones checked with Node 22 (install, build, server start OK) and Node 26 (build OK, server crashes: `sqlite3` binding missing because npm 12 blocked its install script). Logs in `C:\dev\work\EduBase4Teachers\`.

## Decisions
- 2026-12-19 - Keep `sqlite3` with committed install-script approval; `node:sqlite` only as fallback - a rewrite of ~80 db calls before tests exist is the bigger risk (advisor agreed).
- 2026-12-19 - Portfolio-level "done" as listed in Goal - user's decision.

## Next steps
1. Get the user's "да" on the plan, then start step 1.

## Open questions
- License: MIT? (no LICENSE file now)

## Gotchas
- Node 26 / npm 12 blocks dependency install scripts by default (`sqlite3`, `esbuild`, `@tailwindcss/oxide`); `vite build` still works, the server does not start.
- `npm run lint` uses `--ext`, which ESLint 9 flat config ignores; it currently exits 0.
- `postinstall` creates `.env` files from the examples; never read or commit them.
