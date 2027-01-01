<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/banner-ru.png" alt="EduBase4Teachers: материалы к урокам, которыми учителя делятся друг с другом" width="100%"></a></p>

<p align="center"><a href="README.md">English</a> · <b>Русский</b> · <a href="README.kk.md">Қазақша</a></p>

<p align="center">Сайт, где школьные учителя Казахстана делятся материалами к урокам,<br>находят чужие и обсуждают опыт. На русском, казахском и английском.</p>

<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/open-demo-ru.png" alt="Открыть живое демо" height="50"></a><br><sub>Работает прямо в браузере: без установки и регистрации, данные выдуманы</sub></p>

<p align="center">
<a href="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml"><img src="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

## Что умеет

<table>
<tr>
<td width="50%" valign="top"><b>Находит материал за секунды</b><br>Полнотекстовый поиск по релевантности, фильтры по предмету, классу и типу. Они хранятся в адресе, поэтому ссылка их сохраняет.</td>
<td width="50%" valign="top"><b>Открывает файлы на странице</b><br>PDF и картинки видны без скачивания. У материала может быть несколько файлов, загрузка показывает прогресс.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Сам рисует обложки</b><br>У каждого из 27 предметов своя обложка, поэтому каталог похож на полку учебников без единой загруженной картинки.</td>
<td width="50%" valign="top"><b>Ведёт личный кабинет</b><br>Свои материалы с правкой, список сохранённых, профиль и пароль. Администратор модерирует всё.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Есть форум</b><br>Темы, вложения, лайки и эмодзи-реакции; автор может удалить своё сообщение.</td>
<td width="50%" valign="top"><b>Говорит на трёх языках</b><br>Каждый экран, предмет и ошибка сервера есть на русском, казахском и английском. При первом входе берётся язык браузера.</td>
</tr>
</table>

## Как выглядит

![Учитель входит, ищет и фильтрует материалы, открывает и сохраняет один из них, загружает новый, ставит реакции на форуме и переключает язык](docs/demo/demo-ru.gif)

<p align="center"><sub>Вход, поиск, просмотр, загрузка, форум и смена языка меньше чем за 30 секунд</sub></p>

![Каталог материалов](docs/screenshots/ru/materials.png)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/ru/my-materials.png" alt="Мои материалы: форма рисует обложку, пока вы её заполняете"><br><sub>Мои материалы: форма рисует обложку, пока вы её заполняете</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/ru/forum-thread.png" alt="Тема форума с реакциями"><br><sub>Тема форума с реакциями</sub></td>
</tr>
</table>

![Главная, каталог и тема форума на телефоне](docs/readme/phone-ru.png)

<sub>Люди и материалы на картинках выдуманы.</sub>

## Что интересного в коде

- **Демо: тот же сайт без сервера.** [`src/demo/`](src/demo/) отвечает на запросы настоящего интерфейса прямо в браузере: поиск, вход, загрузка, несколько вкладок сразу. CI проверяет, что в обычную сборку ничего из этого не попадает.
- **Ошибки приходят кодами, а не фразами.** Сервер отвечает кодом, а сайт говорит его на языке читателя.
- **Непереведённый текст не пройдёт.** Тесты падают, если в каком-то языке нет ключа или русский текст вписан прямо в компонент.
- **Осторожно с файлами и правами.** Загрузки проверяются по типу и размеру, всё, кроме картинок и PDF, только скачивается, а права администратора выдаёт команда на сервере, и они сверяются с базой.
- **Больше 300 автоматических тестов** API и интерфейса, на Ubuntu и Windows.

## Как устроен

```mermaid
flowchart LR
  browser["Браузер<br>React 19, TypeScript"] -->|"/api, /uploads"| api["API<br>Express 5"]
  api --> db[("База<br>SQLite, FTS5")]
  api --> files["Загруженные файлы<br>server/uploads"]
  api --> news["Новости<br>inform.kz"]
  browser -.->|"сборка демо"| demo["API в браузере<br>src/demo, IndexedDB"]
```

<table>
<tr><td><b>Фронтенд</b></td><td>React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios</td></tr>
<tr><td><b>Бэкенд</b></td><td>Node.js, Express 5, SQLite (<code>sqlite3</code>, FTS5), JWT, bcrypt, Multer, parse5</td></tr>
<tr><td><b>Качество</b></td><td>ESLint 9, <code>node:test</code> + Supertest, Vitest + Testing Library, GitHub Actions (на Ubuntu и Windows)</td></tr>
</table>

## Как запустить

Нужны [Node.js](https://nodejs.org/) 22.12 или новее и Git; отдельный сервер базы данных не нужен.

```bash
git clone https://github.com/GredesCerber/EduBase4Teachers.git
cd EduBase4Teachers
npm install
npm run dev:all
```

Откройте http://localhost:5173. Чтобы заполнить сайт выдуманными учителями и материалами, выполните во втором терминале:

```bash
npm run seed:demo
```

Затем войдите как `aigerim.demo@example.com` с паролем `demo1234`. Содержимое бывает и на казахском (`npm run seed:demo -- --lang kk`), и на английском (`en`); для одной базы выберите один язык.

## Подробности

<details>
<summary><b>Команды</b></summary>
<br>

| Команда | Что делает |
|---|---|
| `npm run dev:all` | API с автоперезапуском и dev-сервер Vite вместе |
| `npm run dev:server` / `npm run dev` | только API / только фронтенд |
| `npm run build` | проверка типов и сборка фронтенда (`dist/`) |
| `npm run admin -- list` | список администраторов; `grant <email> --yes` / `revoke <email> --yes` меняют права существующего аккаунта |
| `npm run tunnel` | показать приложение через [ngrok](https://ngrok.com/): собирает его и публикует сборку вместе с API, но не dev-сервер; нужен настоящий `JWT_SECRET` |
| `npm run lint` | ESLint для фронтенда, сервера и скриптов |
| `npm test` | все тесты: `test:server` (API) и `test:web` (интерфейс) |
| `npm run ci` | lint, сборка и тесты, как в CI |
| `npm run seed:demo` | заполнить запущенный локальный API демо-данными (`-- --lang ru`, `kk` или `en`) |
| `node scripts/record-demo.mjs` | перезаписать демо-GIF в `docs/demo/` (нужны ffmpeg и Playwright, установленный вне репозитория; см. комментарий в начале скрипта) |

</details>

<details>
<summary><b>Настройки</b></summary>
<br>

Настройки сервера лежат в `server/.env` (шаблон: `server/.env.example`):

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `PORT` | `4000` | порт API |
| `API_HOST` | `127.0.0.1` | адрес, на котором API принимает подключения: по умолчанию только с этого компьютера. Чтобы принимать подключения из сети (другое устройство, контейнер, хостинг), задайте `0.0.0.0` |
| `JWT_SECRET` | случайный, создаётся при `npm install` | секрет для подписи токенов. Не короче 32 символов. Если он не задан, слишком короткий или это заглушка, при каждом запуске берётся случайный (всем нужно войти заново); при `NODE_ENV=production` сервер не запустится |
| `DB_PATH` | `server/auth.db` | файл SQLite (относительный путь считается от `server/`); `:memory:` для базы в памяти. Если эта строка уже была в вашем `server/.env`, см. примечание ниже |
| `UPLOADS_DIR` | `server/uploads` | куда сохраняются загруженные файлы |
| `CORS_ORIGINS` | `http://localhost:5173`, `http://127.0.0.1:5173` | адреса через запятую, которым браузер разрешит обращаться к API |

Переменная, заданная в терминале, важнее значения из `server/.env`. Прежние версии не замечали `DB_PATH` в `server/.env` и хранили данные в `server/auth.db`. Если у вас была такая строка, остановите сервер и перенесите `auth.db` на новое место (вместе с `auth.db-wal` и `auth.db-shm`, если они есть) или удалите строку; иначе приложение начнёт с пустой базы (создавая её, сервер выводит предупреждение).

Создать секрет: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

**Фронтенд.** `VITE_API_BASE_URL` в `.env` задаёт адрес API. По умолчанию он не указан: клиент обращается к `/api` по адресу самой страницы, а Vite передаёт запросы в API (`npm run dev`, `npm run preview`).

Если ваш `.env` создан прежней версией, в нём есть строка `VITE_API_BASE_URL=http://localhost:4000/api`. `npm run dev` с ней работает как раньше, но `npm run preview` блокируется правилами CORS. Чтобы пользоваться preview, удалите эту строку и снова выполните `npm run build`. `npm install` не меняет уже существующий `.env`.

</details>

<details>
<summary><b>Права администратора</b></summary>
<br>

Зарегистрируйте аккаунт в приложении, затем выдайте ему права на компьютере, где работает сервер:

```bash
npm run admin -- grant teacher@example.com        # показывает аккаунт, ничего не меняет
npm run admin -- grant teacher@example.com --yes
```

Адреса почты не подтверждаются, поэтому проверьте, что аккаунт принадлежит нужному человеку. Команда работает с той же базой, что и сервер, в том числе с `DB_PATH` из `server/.env`; если для сервера вы задаёте `DB_PATH` в терминале, задайте его и для этой команды. `ADMIN_EMAILS` из прежних версий больше не действует; уже назначенные администраторы сохраняют права.

</details>

<details>
<summary><b>Что где лежит</b></summary>
<br>

- `src/`: SPA. Страницы в `src/pages/`, клиент API в `src/api/axios.ts`, контекст авторизации в `src/auth/`, переводы в `src/i18n/` (по словарю на раздел в `src/i18n/dict/`).
- `shared/catalog.json`: предметы и типы материалов с английскими и казахскими названиями; их используют и сервер (проверка), и клиент (подписи).
- `server/app.js`: приложение Express (маршруты, правила загрузки, заголовки безопасности). `server/index.js` запускает его, в `server/db.js` схема и запросы.
- `server/test/`: тесты API на базе в памяти. `src/**/*.test.tsx`: тесты интерфейса.

</details>

<details>
<summary><b>Демо без сервера</b></summary>
<br>

`npm run build:demo` собирает тот же сайт без сервера, для GitHub Pages: вместо API работает его замена прямо в браузере (`src/demo/`), с выдуманными учителями, материалами и темами форума. Поиск, фильтры, просмотр, скачивание, избранное, загрузка, форум и смена языка работают; всё, что делает посетитель, остаётся в его браузере (IndexedDB) до нажатия «Начать заново». Выдуманные материалы есть на всех трёх языках, поэтому в демо переключатель переводит и их. Полоса сверху говорит, что это демо, и одним нажатием входит как демо-учитель. Администратора в демо нет, новости в нём выдуманы.

`npm run preview:demo` открывает результат на http://localhost:4173/EduBase4Teachers/. Публикует его по адресу https://gredescerber.github.io/EduBase4Teachers/ workflow `.github/workflows/pages.yml`, только при запуске вручную. В обычной сборке от демо ничего нет, это проверяет CI.

</details>

<details>
<summary><b>Безопасность</b></summary>
<br>

- API и dev-сервер Vite доступны только с этого компьютера (для API это меняет `API_HOST`). Dev-сервер не отдаёт папку API, базы данных и файлы окружения. Чтобы показать приложение другим, используйте `npm run tunnel` или разверните сборку.
- Пароли хешируются bcrypt. Токены подписаны (JWT); права администратора выдаются только командой на сервере и сверяются с базой при каждом действии, которое их требует.
- CORS разрешает только адреса из настроек.
- Загрузки ограничены по MIME-типу и размеру. Файлы отдаются с `X-Content-Type-Options: nosniff`; всё, кроме изображений и PDF, отдаётся как скачивание.

</details>

<details>
<summary><b>Маршруты API</b></summary>
<br>

Все маршруты начинаются с `/api`. Маршрутам с авторизацией нужен заголовок `Authorization: Bearer <token>`.

| Раздел | Маршруты |
|---|---|
| Авторизация | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `POST /auth/change-password` |
| Материалы | `GET /materials` (поиск и фильтры), `POST /materials` (multipart), `PUT`/`DELETE /materials/:id`, `GET /materials/mine`, `GET /materials/favorites`, `POST`/`DELETE /materials/:id/favorite`, работа с файлами в `/materials/:id/files` и `/files/:id` |
| Форум | `GET`/`POST /forum/threads`, `GET /forum/threads/:id` (последние 100 сообщений, более ранние через `?before=<id сообщения>`), `POST /forum/threads/:id/posts`, `POST /forum/threads/:id/like`, `POST /forum/posts/:id/react`, `DELETE /forum/posts/:id` (автор или администратор), `DELETE /forum/threads/:id` (администратор) |
| Прочее | `GET /health`, `GET /stats`, `GET /news/inform` |

</details>

<details>
<summary><b>Тесты</b></summary>
<br>

`npm test` запускает всё; `npm run ci` добавляет lint и сборку, как GitHub Actions на Ubuntu (Node 22) и Windows (Node 26). Тестам интерфейса нужен Node 22.22.2+, 24.15+ или 26+.

- **API:** `node:test` и Supertest с базой SQLite в памяти: вход, материалы, загрузки, права, сохранённые, форум, правила безопасности. Источник новостей подменяется, сеть не нужна.
- **Интерфейс:** Vitest и Testing Library: страницы, формы, клавиатура, переводы, демо.

</details>

## Лицензия

[MIT](LICENSE)
