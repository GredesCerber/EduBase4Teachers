<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/banner-kk.png" alt="EduBase4Teachers: мұғалімдер бір-бірімен бөлісетін сабақ материалдары" width="100%"></a></p>

<p align="center"><a href="README.md">English</a> · <a href="README.ru.md">Русский</a> · <b>Қазақша</b></p>

<p align="center">Қазақстан мектептерінің мұғалімдері сабақ материалдарымен бөлісетін,<br>әріптестерінің материалдарын табатын және тәжірибе талқылайтын сайт. Қазақ, орыс және ағылшын тілдерінде.</p>

<p align="center"><a href="https://gredescerber.github.io/EduBase4Teachers/"><img src="docs/readme/open-demo-kk.png" alt="Демоны ашу" height="50"></a><br><sub>Браузердің өзінде жұмыс істейді: орнату да, тіркелу де керек емес, деректер ойдан шығарылған</sub></p>

<p align="center">
<a href="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml"><img src="https://github.com/GredesCerber/EduBase4Teachers/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

## Не істей алады

<table>
<tr>
<td width="50%" valign="top"><b>Материалды бірнеше секундта табады</b><br>Сәйкестігі бойынша реттейтін толық мәтіндік іздеу, пән, сынып және түр бойынша сүзгілер. Олар мекенжайда сақталады, сондықтан сілтемемен бөлісуге болады.</td>
<td width="50%" valign="top"><b>Файлдарды беттің өзінде ашады</b><br>PDF пен суреттер жүктеп алмай-ақ көрінеді. Бір материалда бірнеше файл болуы мүмкін, жүктеу барысы көрсетіледі.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Мұқабаны өзі салады</b><br>27 пәннің әрқайсысының өз мұқабасы бар, сондықтан каталог оқулық сөресіне ұқсайды.</td>
<td width="50%" valign="top"><b>Жеке кабинеті бар</b><br>Өз материалдарыңыз, сақталғандар тізімі, профиль және құпиясөз. Әкімші бәрін модерациялайды.</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Форумы бар</b><br>Тақырыптар, тіркелген файлдар, лайктар және эмодзи реакциялар; автор өз хабарламасын жоя алады.</td>
<td width="50%" valign="top"><b>Үш тілде сөйлейді</b><br>Әр экран, пән және сервер қатесі қазақ, орыс және ағылшын тілдерінде. Алғаш кіргенде браузер тілі алынады.</td>
</tr>
</table>

## Қалай көрінеді

![Мұғалім сайтқа кіреді, материалдарды іздеп, сүзеді, біреуін ашып, сақтайды, жаңасын жүктейді, форумда реакция қояды және тілді ауыстырады](docs/demo/demo-kk.gif)

<p align="center"><sub>Кіру, іздеу, қарау, жүктеу, форум және тіл ауыстыру: 30 секундқа жетпейді</sub></p>

![Материалдар каталогы](docs/screenshots/kk/materials.png)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/kk/my-materials.png" alt="Менің материалдарым: форманы толтырып жатқанда мұқаба салынып тұрады"><br><sub>Менің материалдарым: форманы толтырып жатқанда мұқаба салынып тұрады</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/kk/forum-thread.png" alt="Реакциялары бар форум тақырыбы"><br><sub>Реакциялары бар форум тақырыбы</sub></td>
</tr>
</table>

![Телефондағы басты бет, каталог және форум тақырыбы](docs/readme/phone-kk.png)

<sub>Суреттердегі адамдар мен материалдар ойдан шығарылған.</sub>

## Қалай құрылған

```mermaid
flowchart LR
  browser["Браузер<br>React 19, TypeScript"] -->|"/api, /uploads"| api["API<br>Express 5"]
  api --> db[("Дерекқор<br>SQLite, FTS5")]
  api --> files["Жүктелген файлдар<br>server/uploads"]
  api --> news["Жаңалықтар<br>inform.kz"]
  browser -.->|"демо нұсқасы"| demo["Браузердегі API<br>src/demo, IndexedDB"]
```

<table>
<tr><td><b>Фронтенд</b></td><td>React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Axios</td></tr>
<tr><td><b>Бэкенд</b></td><td>Node.js, Express 5, SQLite (<code>sqlite3</code>, FTS5), JWT, bcrypt, Multer, parse5</td></tr>
<tr><td><b>Сапа</b></td><td>ESLint 9, <code>node:test</code> + Supertest, Vitest + Testing Library, GitHub Actions (Ubuntu және Windows)</td></tr>
</table>

API мен интерфейсті 300-ден астам автоматты тест тексереді. Демо: сол сайттың серверсіз нұсқасы, сұрауларға браузердің өзінде [`src/demo/`](src/demo/) жауап береді.

## Қалай іске қосуға болады

[Node.js](https://nodejs.org/) 22.12 немесе одан жаңа нұсқасы және Git керек; бөлек дерекқор серверінің қажеті жоқ.

```bash
git clone https://github.com/GredesCerber/EduBase4Teachers.git
cd EduBase4Teachers
npm install
npm run dev:all
```

http://localhost:5173 мекенжайын ашыңыз. Сайтты ойдан шығарылған мұғалімдермен және материалдармен толтыру үшін екінші терминалда мынаны орындаңыз:

```bash
npm run seed:demo -- --lang kk
```

Содан кейін `aigerim.demo@example.com` мекенжайымен және `demo1234` құпиясөзімен кіріңіз.

Командалар, баптаулар, қауіпсіздік және API маршруттары [орысша](README.ru.md#подробности) және [ағылшынша](README.md#details) README файлдарында сипатталған.

## Лицензия

[MIT](LICENSE)
