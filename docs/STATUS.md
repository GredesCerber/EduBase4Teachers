# Status

Updated: 2027-01-01, Claude

## Goal
Bring the old pet project to portfolio level for hh and freelance (user's decision, 2026-12-19). "Done" means:
- the project starts on a clean Windows machine by following the README;
- `README.md` (English) and `README.ru.md` (Russian) with a language switch, screenshots, features, stack, quick start;
- repository description and topics on GitHub;
- basic tests and CI on GitHub Actions;
- obvious bugs found in the audit are fixed.
The demo was published on 2027-01-01 after the user's "да"; publishing a new version needs one again.

## Plan (approved by the user 2026-12-19)

**In scope:** clean-machine install, bug and security fixes found in the audit, API tests + a few frontend tests, CI, bilingual README with screenshots, repo description/topics.
**Out of scope:** moving the server to TypeScript, bringing back Kazakh i18n, major dependency upgrades (Vite 5 -> 6/7, etc.). The redesign, the pages behind the stub links and a browser demo were out of scope until 2027-01-01, when the user asked for them.

Each step is its own branch and PR into `main`.

1. **Clean install on any current Node.** `engines: ">=22"`, `.nvmrc` 22; commit the npm 12 install-script approval for `sqlite3`, `esbuild`, `@tailwindcss/oxide` so install works on Node 26 too. Verify on fresh clones with Node 22 and Node 26. If the approval does not work on a fresh Node 26 clone, fall back to the built-in `node:sqlite` (db.js is already a promise-wrapped boundary). Delete the duplicate `server/package-lock.json`. `npm audit fix` without breaking upgrades (CI is not gated on audit).
2. **Backend, part A: testable app + test harness.** Export `app` separately from `listen`; awaitable `initDb`; `DB_PATH=:memory:` and uploads dir from env; API tests with `node:test` + `supertest` that pin the current behaviour (auth, materials CRUD + upload, favorites, forum, permissions; news scraper mocked, no network). First CI: Node 22 on ubuntu + Node 26 on windows: install, lint, build, API tests, server boot smoke test.
3. **Backend, part B: fixes, each with a test.** No `dev-secret` JWT fallback in production; CORS allowlist from env; `nosniff` (and `attachment` for non-previewable types) on `/uploads`; 404 instead of 500 when posting to a missing thread; same password rule on register and change-password; admin rights re-read from the DB, not trusted from an old token.
4. **Frontend fixes, cleanup, frontend tests.** Error handling on Materials and Forum (catch + message, ignore stale responses); axios 401 interceptor that logs out; AuthContext fixes; Settings updates the user in context; remove dead code (`src/utils/storage.ts`, `AccountLatest.tsx`, `Contacts.tsx`, unused API helpers, empty `tailwind.config.js`, scaffold `.github/copilot-instructions.md`, broken VS Code tasks); stub pages marked "coming soon"; make `npm run lint` really lint (drop `--ext`) and fix what it finds. A few Vitest + Testing Library tests (auth flow, materials list states) added to CI.
5. **README and GitHub presentation.** Demo seed script with clearly fake data (materials, forum, cached news) for screenshots; 4-5 screenshots in `docs/screenshots/`; `README.md` (EN) and `README.ru.md` (RU) with the language switch, features, stack, architecture sketch, Windows quick start, scripts, env vars, API overview, tests; a LICENSE file (MIT); description and topics with `gh repo edit`.

**Deferred (not obvious bugs, or need the deploy):** rate limiting. The other items of this list were fixed on 2026-12-22 and 2026-12-31.

**Risks**
- Native `sqlite3` on new Node/npm versions (the clean-machine goal depends on it).
- The news feed scrapes inform.kz live: tests must mock it, and the screenshot may depend on the site being up.
- The server is one 1250-line file; tests pinning current behaviour come first (step 2), fixes after (step 3).
- Making lint real may surface many errors; fix them in step 4, budgeted.
- Screenshots need realistic but fake content (no real people's data).

## In progress
- (none)

## Done recently
- 2027-01-01 New README in three languages (`README.kk.md` is new and shorter, it points to the others for the details): a banner and a link to the demo first, long technical sections folded. Pictures and GIFs retaken with the EN | RU | KZ switch.
- 2027-01-01 Kazakh as the third language of the site (EN | RU | KZ, code `kk`): all UI text, subjects and types, the content and files of the demo. Translated by Claude and proofread in a fresh context; not yet read by a native speaker. Dates and numbers use `ru-KZ`, because Chromium has no Kazakh locale data.
- 2027-01-01 Demo without a server, published at https://gredescerber.github.io/EduBase4Teachers/ after the user's "да" ([PR #39](https://github.com/GredesCerber/EduBase4Teachers/pull/39)): `npm run build:demo`, `src/demo/`, workflow `pages.yml`. It is not published on a push: after a change start "Demo on GitHub Pages" by hand.
  - Same frontend; axios gets an adapter that answers from data in the browser. Statuses, error codes and search results were compared with the real server on about a hundred requests (once, by hand).
  - Checked in Chromium from a static server under `/EduBase4Teachers/` with a 404.html fallback: search, filters, preview address, downloads, upload and its survival of a reload, favorites, forum, languages, reset, reload of inner pages; no request left the site. CI checks that the ordinary build has nothing of the demo.
  - Reviewed in a fresh context before the pull requests were called ready; 12 findings, all fixed. Among them: two tabs of the demo overwrote each other's changes, and the one-click sign-in could erase them.
  - The news page names the source on each piece of news instead of in its heading.
- 2027-01-01 New look, "a shelf of textbooks" (chosen by the user from three directions), on every page, phone and desktop, EN and RU ([PR #38](https://github.com/GredesCerber/EduBase4Teachers/pull/38)):
  - a cover drawn for each of the 27 subjects (`src/covers/art.tsx`, key `art` in `shared/catalog.json`), the Geologica font served with the site, colours and shared classes in `src/index.css`;
  - the catalogue keeps its filters in the address and has them in a column on the left; the details and the preview open over the page;
  - the stub pages are gone: the old addresses lead to the filtered catalogue and the forum, the footer links are real;
  - the demo content is one file, `shared/demo.json`; README pictures and GIFs retaken.
- 2027-01-01 Last round of small defects, each with a test:
  - while a save is running, the edit dialogs on "My materials" and the admin page and the form of a new material take no changes (they would not be saved), and the dialogs stay open until the result is known; Tab does not leave a dialog whose controls are disabled;
  - simultaneous deletions of the files of a material always leave one;
  - titles and descriptions are stored with composed letters (macOS pastes `й` as two characters), so they are found by a query typed as usual; the server corrects older rows when it starts;
  - the forum search takes `%` and `_` as they are typed;
  - a request with files may carry six text fields of up to 256 KB each, enough for every form.
  - Checked: `npm run lint`, `npm run build`, `npm run test:server`, `npm run test:web` on Node 22.
- 2026-12-31 Two small server defects, each with a test ([PR #36](https://github.com/GredesCerber/EduBase4Teachers/pull/36)): what the server reads of an upload is limited. One above the largest allowed request (ten files of 20 MB and room for the text fields) has 3 seconds and as many bytes again to end, then it is answered and its connection closes a second later; an ended session still gets 401. The upload forms leave out files above 20 MB and refuse more files than one request can hold before anything is sent. The catalogue search finds titles with `№`, `²`, `½` and full-width letters the way they are written.
- 2026-12-31 Deleting on the forum, the last point of issue #26, with tests: an author deletes own messages, an administrator any message or thread; the files go too, and the thread counters are counted again from the messages.
- 2026-12-31 Small server defects, each with a test: a request the server cannot read (broken JSON or address, no body, too large, a list or an object in place of text) answers `bad_request` or the usual field error instead of 500; a fractional `limit` or `offset` is rounded down; a forum message that could not be saved leaves no file on disk. Three nested packages updated in the lock file, `npm audit` reports nothing.
- 2026-12-31 Second round on issue #26 ([PR #33](https://github.com/GredesCerber/EduBase4Teachers/pull/33)), with tests: the lists on "My materials" and on the admin page follow file changes made in the edit dialog, also after Cancel; every file deletion there asks first; "My materials" says when a file action failed; Save and the file buttons wait for each other; a saved edit on the admin page shows even when reading its files again fails. Its first three items were already fixed in PR #27, the last one is the entry above.
- 2026-12-31 After sign-in or sign-up a guest returns to the page they came from ("My materials" when there is none); empty files are refused by the API (`empty_file`) and named in the file picker. Each with a test.
- 2026-12-31 Usability pass, same look: material lists use the full width of a phone and no longer cut titles; larger touch targets; visible labels on sign-in and sign-up; dialogs close with Escape and take the focus; an empty search says "Nothing found"; file pickers no longer compete with Save. Second round: Save stays in view in the edit dialog on phones; "Add material" on the catalogue and "Ask a question" at the top of the forum; guests get links to sign in and sign up; catalogue file links say "Download". README pictures and GIFs were retaken on Linux, so their font differs from the earlier ones.
- 2026-12-31 Defects from the review of 31 December, issues #18-#26, each with a test ([PR #27](https://github.com/GredesCerber/EduBase4Teachers/pull/27)):
  - search: materials accept hyphens and the words AND, OR, NOT; the forum finds Russian titles in any case (new column `title_lower`, filled in when the server starts);
  - accounts: a mistyped current password in Settings no longer signs the user out; passwords are used as typed, and older accounts keep working; a server or network error on page load no longer deletes the token;
  - forum: a thread shows its latest 100 messages, with a button for the earlier ones (`?before=<id>`);
  - files: uploads have no client timeout; the database stores the path of a file, not the host, and links encode its name (older rows work without a migration); download links follow `VITE_API_BASE_URL`;
  - the view counter grows when a preview opens; "My materials" shows a load error.
  - Checked before the PR: `npm run ci` (lint, type check, build, API and UI tests) on Node 22.
- 2026-12-31 Second review as a newcomer (README from scratch, browser on desktop and phone, both languages, direct API requests), each defect with a test ([PR #28](https://github.com/GredesCerber/EduBase4Teachers/pull/28)); issues #18-#26 are in PR #27:
  - files: a refused update or forum post leaves no file on disk; the old main file is removed only after the database update; long Cyrillic file names are accepted; forum attachments download under their own names; a large upload with an ended session gets 401;
  - search finds words with punctuation inside (`Let's`, `1.5`, `Excel/Word`);
  - a double click in the forum sends one message and creates one thread; two simultaneous sign-ups with one address give 409, not 500; a blank material title is refused;
  - links typed without `https://` open their own site; "My materials" fits a phone screen; "Saved" shows load and removal errors;
  - the header menu no longer runs off the screen between 768 and 1280 px (tablets, small laptops): the menu button is shown there;
  - the Vite proxy uses `PORT` from the shell or `server/.env`.
- 2026-12-23 Seven small defects, each with a test ([PR #16](https://github.com/GredesCerber/EduBase4Teachers/pull/16)): `DB_PATH` from `server/.env` works for the server and `npm run admin`; the API listens on 127.0.0.1 unless `API_HOST` is set; "change password" works right after an e-mail change; spaces around an e-mail do not matter; `/materials/:id/files` and `/mains` store all files of a request or none; the forum file picker is empty after a post; a new `.env` keeps the client on the Vite proxy.
- 2026-12-23 `domutils` alerts (5), [PR #13](https://github.com/GredesCerber/EduBase4Teachers/pull/13): the news parser uses parse5, css-select and domutils directly instead of cheerio.
- 2026-12-22 Dependabot alerts (39), [PR #11](https://github.com/GredesCerber/EduBase4Teachers/pull/11): npm `overrides` for `cheerio` and `sqlite3`, Tailwind 4.3.5; `npm audit` 15 -> 0.
- 2026-12-23 Security defaults ([PR #12](https://github.com/GredesCerber/EduBase4Teachers/pull/12)): the dev server is local and does not serve `server/` or databases; `npm run tunnel` publishes the build, not the dev server; placeholder JWT secrets are not accepted; admin rights come only from `npm run admin`.
- 2026-12-22 Dependency updates, [PR #9](https://github.com/GredesCerber/EduBase4Teachers/pull/9): Vite 8, Vitest 5, React plugin 6, React Router 7; `engines` becomes `>=22.12.0`. sqlite3 6 and React Router 8 are left out (reasons in the PR).
- 2026-12-22 Deferred defects fixed, each with a test (`fix/deferred-defects`): a failed extra upload on "My materials" no longer leaves the material unlisted or creates a duplicate on retry; "remove" updates the file picker; the progress bar clears after a failed save; the edit dialog shows save errors; a busy port is an error, not "listening"; favorite star, thread like and post reaction are safe against double requests; the e-mail is lowercased on profile update; a failed material create removes its uploaded files.
- 2026-12-22 README demo GIFs (`docs/demo/demo-en.gif`, `demo-ru.gif`, about 27 s each) and the script that records them, `scripts/record-demo.mjs` ([PR #8](https://github.com/GredesCerber/EduBase4Teachers/pull/8)).
- 2026-12-22 Fixed: after saving a material the file pickers on "My materials" appeared twice (both `FileInput`s had the same React key). Found while recording the demo; covered by `src/pages/MyMaterials.test.tsx` (same PR).
- 2026-12-21 Bilingual UI (EN/RU): [PR #6](https://github.com/GredesCerber/EduBase4Teachers/pull/6) merged into `main` after the user's "да" (CI green on ubuntu/Node 22 and windows/Node 26). Contents: EN | RU switch in the header; all UI text in `src/i18n/dict/*`; API errors return codes translated on the client; subjects/types in `shared/catalog.json` (server whitelist + EN labels); `seed:demo -- --lang en`; screenshots in `docs/screenshots/en|ru/`.
- Earlier: the portfolio plan is complete. On 2026-12-19 [PR #1](https://github.com/GredesCerber/EduBase4Teachers/pull/1), [PR #3](https://github.com/GredesCerber/EduBase4Teachers/pull/3) and [PR #4](https://github.com/GredesCerber/EduBase4Teachers/pull/4) were merged into `main` in that order (regular merges); [PR #2](https://github.com/GredesCerber/EduBase4Teachers/pull/2) was closed because its commits came in through #4. CI on `main` after the last merge: green on ubuntu/Node 22 and windows/Node 26. Repo description and topics are set.
- 2026-12-19 Audit: fresh clones with Node 22 (OK) and Node 26 (server crashed: npm 12 blocked the `sqlite3` install script). Fixed with `allowScripts` in package.json; both verified on fresh clones.
- 2026-12-19 Server split into `server/app.js` + `server/index.js`; 40 API tests; security fixes; FTS search bug fixed (`no such column: f`).
- 2026-12-19 Frontend error handling, 401 logout, dead code removed, real lint, 13 UI tests.
- 2026-12-19 inform.kz answers 403 to all automated requests (incl. RSS); the news page now says the source is unavailable instead of "no news". Not bypassed on purpose.

## Decisions
- 2026-12-19 - Keep `sqlite3` with committed install-script approval (`allowScripts`); `node:sqlite` only as fallback - a rewrite of ~80 db calls before tests exist is the bigger risk (advisor agreed).
- 2026-12-19 - Do not work around inform.kz bot protection; show "source unavailable" - scraping against the site's will is not something to show in a portfolio.
- 2026-12-19 - License: MIT - user's decision.
- 2026-12-19 - Portfolio-level "done" as listed in Goal - user's decision.
- 2026-12-23 - The news parser uses parse5, css-select and domutils directly (`server/html.js`) instead of cheerio: cheerio-select 2.1.0 does not work with the fixed domutils 4.1, and no compatible release exists yet.
- 2026-12-22 - Security fixes for `sqlite3` 5.1.7 go through `overrides` in package.json: sqlite3 6.0.1 needs GLIBC 2.38 and still pulls tar 7. `node-gyp` is 13.2 because older ones crash with tar 8 ("extract needs input or file"); it is an optional dependency, used only where sqlite3 has no prebuilt binary, and it needs Node >= 22.22.2.

## Next steps
The project is at its finish line: nothing is planned, only new real breakage gets fixed. Each of these waits for the user's go-ahead: rate limiting (goes with a deploy of the server), replacing `sqlite3` (unmaintained; `node:sqlite` is the candidate), a different news source.

## Open questions
- (none)

## Gotchas
- All GitHub Pages sites of one account share one origin, so the demo shares `localStorage` (`token`, `lang`) with the account's other demos there: a sign-in in one can end the one in another. Nothing secret is stored.
- After changing `shared/demo.json` raise `STATE_VERSION` in `src/demo/data.ts`, or returning visitors keep the old content.
- `overrides`: npm does not re-resolve packages that are already locked. After editing them run `npm update --package-lock-only <package names>` and check with `npm ls`.
- The busy-port test (`server/test/listen.test.js`) gives the child server 20 s to start; it fails with an empty stderr when the CPU is fully loaded. Rerun it alone.
- Demo GIFs: with ports 4000 and 5173 free and ffmpeg on PATH, run `node scripts/record-demo.mjs --playwright <work folder>\pw` (work folder: see AGENTS.md; Playwright 1.64.0 there matches the installed Chromium 1248). It makes its own temporary database per language. Then check the frames by eye: the script clicks interface labels, so update its `TEXT` table when those change.
- `sqlite3` 6.0.1's Linux prebuild needs GLIBC 2.38 (Debian 12 and Ubuntu 22.04 are older); 5.1.7 needs 2.4.
- In Git Bash, `VITE_API_BASE_URL=/api npm run build` turns `/api` into a Windows path; set `MSYS_NO_PATHCONV=1`.
- npm 12 (Node 26) runs dependency install scripts only for packages listed in `allowScripts` in package.json. A new native dependency must be added there.
- `postinstall` creates `.env` files from the examples; never read or commit them. It never changes existing ones, so a `.env` made before 2026-12-23 still has `VITE_API_BASE_URL=http://localhost:4000/api` (what to change: README, "Frontend").
- `server/env.js` loads `server/.env` and must stay the first import of `app.js`, `db.js` and `admin.js`: `db.js` opens the database while it is being imported.
- Vite runs one preview per project: a second one exits with "Found another Vite preview process".
- Screenshots: `shoot-i18n.mjs <repo> <workDir>` in the work folder (not in the repo) with Vite running on 5173 and port 4000 free: for each language it starts the API on a fresh DB, runs `seed:demo --lang <lang>`, and saves 5 PNGs at 1366x860 to `docs/screenshots/<lang>/`.
- A new UI string goes into the right `src/i18n/dict/<area>.ts` in both `ru` and `en`; the Cyrillic-scan test fails on hard-coded Russian in `src/`. A new subject or type goes into `shared/catalog.json` with its English label.
- inform.kz blocks automated requests (403), so the news page is usually empty locally.
