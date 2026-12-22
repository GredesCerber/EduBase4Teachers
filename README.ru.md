<p align="right"><a href="README.md">English</a> | <b>Русский</b></p>

# EduBase4Teachers

[![CI](https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml/badge.svg)](https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Методический онлайн-ресурс для школьных учителей Казахстана. Учителя делятся материалами к урокам, находят их через полнотекстовый поиск и фильтры, сохраняют в избранное и обсуждают опыт на форуме. Интерфейс двуязычный: английский и русский, переключатель EN | RU в шапке.

![Демо: учитель входит, ищет и фильтрует материалы, открывает превью и сохраняет материал, загружает новый, ставит реакции в ветке форума и переключает интерфейс на английский](docs/demo/demo-ru.gif)

*Вход, поиск, превью, загрузка, форум и смена языка меньше чем за 30 секунд (вымышленные демо-данные).*

![Каталог материалов](docs/screenshots/ru/materials.png)

## Возможности

- **Аккаунты:** регистрация и вход по JWT, смена профиля и пароля, роль администратора по e-mail.
- **Каталог материалов:** полнотекстовый поиск (SQLite FTS5, сортировка по релевантности), фильтры по предмету, классу и типу материала, сортировка по дате и популярности, постраничный вывод.
- **Загрузка файлов:** несколько файлов на материал (основные и дополнительные), прогресс загрузки, скачивание с исходным именем, предпросмотр изображений и PDF.
- **Избранное и счётчики:** избранное хранится на сервере, есть счётчики просмотров и скачиваний.
- **Личный кабинет:** «Мои материалы» с созданием, правкой и удалением, сохранённые материалы, настройки.
- **Форум:** ветки, сообщения с вложениями, лайки веток и эмодзи-реакции.
- **Новости:** лента новостей образования с inform.kz. Источник может блокировать автоматические запросы; тогда страница сообщает об этом.
- **Администрирование:** модерация всех материалов.
- **Два языка:** все экраны на английском и русском. Выбор сохраняется в браузере, при первом входе берётся язык браузера. Ошибки сервера приходят кодами и переводятся на клиенте, даты и числа оформлены по выбранному языку. Пользовательский контент показывается как есть.

## Скриншоты

| Главная | Мои материалы: форма загрузки |
|---|---|
| ![Главная](docs/screenshots/ru/home.png) | ![Форма загрузки](docs/screenshots/ru/my-materials.png) |
| **Форум** | **Ветка форума** |
| ![Форум](docs/screenshots/ru/forum.png) | ![Ветка](docs/screenshots/ru/forum-thread.png) |

На скриншотах вымышленные демо-данные из `npm run seed:demo`. Английские скриншоты лежат в [`docs/screenshots/en/`](docs/screenshots/en/).

## Стек

| Слой | Технологии |
|---|---|
| Фронтенд | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios |
| Бэкенд | Node.js, Express 5, SQLite (`sqlite3`, FTS5), JWT (`jsonwebtoken`), bcrypt, Multer, parse5 + css-select |
| Качество | ESLint 9 (typescript-eslint, react-hooks), `node:test` + Supertest (API), Vitest + Testing Library (UI), GitHub Actions на Ubuntu и Windows |

## Архитектура

```
Браузер ── React SPA (Vite, :5173)
              │  /api/*, /uploads/*  (прокси Vite)
              ▼
         Express API (:4000) ── файл SQLite (server/auth.db, индекс FTS5)
              │                └─ загруженные файлы (server/uploads/)
              └─ парсер новостей ── inform.kz
```

- `src/`: SPA. Страницы в `src/pages/`, клиент API в `src/api/axios.ts`, контекст авторизации в `src/auth/`, переводы в `src/i18n/` (по словарю на раздел в `src/i18n/dict/`).
- `shared/catalog.json`: предметы и типы материалов с английскими названиями; их используют и сервер (проверка), и клиент (подписи).
- `server/app.js`: приложение Express (маршруты, правила загрузки, заголовки безопасности). `server/index.js` запускает его, в `server/db.js` схема и запросы.
- `server/test/`: тесты API на базе в памяти. `src/**/*.test.tsx`: тесты интерфейса.

## Быстрый старт (Windows, macOS, Linux)

Нужны [Node.js](https://nodejs.org/) 22.12 или новее (проверено на 22 и 26; фронтенд-тестам нужна 22.22.2 или новее) и Git. Отдельный сервер БД не нужен.

```bash
git clone https://github.com/GredesCerber/EduBase4Teachers.git
cd EduBase4Teachers
npm install
npm run dev:all
```

Откройте http://localhost:5173. `npm install` заодно создаёт `.env` и `server/.env` из файлов-примеров и папку для загрузок.

Демо-данные по желанию (три вымышленных учителя, восемь материалов, ветки форума). Пока API запущен, выполните во втором терминале:

```bash
npm run seed:demo              # демо-данные на русском
npm run seed:demo -- --lang en # демо-данные на английском
```

Для одной базы выберите один вариант. Затем войдите как `aigerim.demo@example.com` с паролем `demo1234`.

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev:all` | API с автоперезапуском и dev-сервер Vite вместе |
| `npm run dev:server` / `npm run dev` | только API / только фронтенд |
| `npm run build` | проверка типов и сборка фронтенда (`dist/`) |
| `npm run lint` | ESLint для фронтенда, сервера и скриптов |
| `npm test` | все тесты: `test:server` (API) и `test:web` (интерфейс) |
| `npm run ci` | lint, сборка и тесты, как в CI |
| `npm run seed:demo` | заполнить запущенный локальный API демо-данными (`-- --lang en` для английских) |
| `node scripts/record-demo.mjs` | перезаписать демо-GIF в `docs/demo/` (нужны ffmpeg и Playwright, установленный вне репозитория; см. комментарий в начале скрипта) |

## Настройки

Настройки сервера лежат в `server/.env` (шаблон: `server/.env.example`):

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `PORT` | `4000` | порт API |
| `JWT_SECRET` | запасное значение только для разработки | секрет для подписи токенов; **обязателен** при `NODE_ENV=production` (без него сервер не запустится) |
| `DB_PATH` | `server/auth.db` | файл SQLite; `:memory:` для базы в памяти |
| `UPLOADS_DIR` | `server/uploads` | куда сохраняются загруженные файлы |
| `ADMIN_EMAILS` | нет | e-mail через запятую, которым выдаётся роль администратора |
| `CORS_ORIGINS` | `http://localhost:5173`, `http://127.0.0.1:5173` | адреса через запятую, которым браузер разрешит обращаться к API |

Фронтенд: `VITE_API_BASE_URL` в `.env` (по умолчанию `/api` через прокси Vite).

## Безопасность

- Пароли хешируются bcrypt. Токены подписаны (JWT); права администратора сверяются с базой при каждом действии, которое их требует.
- CORS разрешает только адреса из настроек.
- Загрузки ограничены по MIME-типу и размеру. Файлы отдаются с `X-Content-Type-Options: nosniff`; всё, кроме изображений и PDF, отдаётся как скачивание.

## Обзор API

Все маршруты начинаются с `/api`. Маршрутам с авторизацией нужен заголовок `Authorization: Bearer <token>`.

| Раздел | Маршруты |
|---|---|
| Авторизация | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `POST /auth/change-password` |
| Материалы | `GET /materials` (поиск и фильтры), `POST /materials` (multipart), `PUT`/`DELETE /materials/:id`, `GET /materials/mine`, `GET /materials/favorites`, `POST`/`DELETE /materials/:id/favorite`, работа с файлами в `/materials/:id/files` и `/files/:id` |
| Форум | `GET`/`POST /forum/threads`, `GET /forum/threads/:id`, `POST /forum/threads/:id/posts`, `POST /forum/threads/:id/like`, `POST /forum/posts/:id/react` |
| Прочее | `GET /health`, `GET /stats`, `GET /news/inform` |

## Тесты и CI

```bash
npm test
```

- API: 40 тестов на `node:test` и Supertest с базой SQLite в памяти (авторизация, материалы, загрузки, права доступа, избранное, форум, правила безопасности). Источник новостей подменяется, сеть тестам не нужна.
- Интерфейс: Vitest и Testing Library (вход, выход при истёкшем токене, состояния списка материалов, формат дат).
- GitHub Actions запускает lint, сборку, оба набора тестов и проверку запуска сервера на Ubuntu (Node 22) и Windows (Node 26).

## Лицензия

[MIT](LICENSE)
