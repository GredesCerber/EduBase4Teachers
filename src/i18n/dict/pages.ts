// Strings for the 'pages' area. Keys are 'pages.<name>'. See common.ts for the format.

export const ru = {
  'pages.crumb.notes': 'Конспект',
  'pages.crumb.presentations': 'Презентации',
  'pages.crumb.programs': 'Рабочие программы',
  'pages.crumb.login': 'Вход',
  'pages.breadcrumbs.label': 'Хлебные крошки',
  'pages.accountNav.label': 'Навигация аккаунта',

  'pages.comingSoon.badge': 'Скоро',
  'pages.comingSoon.title': 'Раздел в разработке',

  'pages.confirm.title': 'Подтвердите действие',
  'pages.confirm.description': 'Вы уверены, что хотите выполнить это действие?',
  'pages.confirm.deleting': 'Удаление...',

  'pages.fileInput.choose': 'Выберите файл',
  'pages.fileInput.clear': 'Очистить',
  'pages.fileInput.size': '{n} КБ',
  'pages.fileInput.empty': 'Не добавлено, файл пустой: {names}',

  'pages.star.remove': 'Убрать из сохранённых',

  'pages.footer.contacts': 'Контакты:',

  'pages.about.title': 'О проекте',
  'pages.about.intro':
    'EduBase4Teachers — это методическая онлайн-платформа для учителей, студентов педагогических вузов и методистов. Наша цель — объединить педагогов и создать удобное пространство для обмена опытом, хранения и использования учебных материалов.',
  'pages.about.findTitle': 'Что вы найдёте на платформе:',
  'pages.about.find1': 'готовые конспекты уроков, презентации и рабочие программы;',
  'pages.about.find2': 'методические рекомендации;',
  'pages.about.find3': 'разработки педагогов со всей страны;',
  'pages.about.find4': 'раздел для общения и обмена опытом.',
  'pages.about.forTitle': 'Для кого создан ресурс:',
  'pages.about.for1': 'учителей школ разных предметов;',
  'pages.about.for2': 'студентов педагогических специальностей;',
  'pages.about.for3': 'методистов и завучей;',
  'pages.about.for4': 'преподавателей курсов повышения квалификации.',
  'pages.about.missionTitle': 'Наша миссия',
  'pages.about.mission':
    'Помогать учителям экономить время на подготовке и находить новые идеи для уроков, а также развивать профессиональное сообщество педагогов.',

  'pages.best.title': 'Лучшие практики',
  'pages.best.description': 'Здесь появятся подборки успешных методик и кейсов.',
  'pages.notes.title': 'Конспекты',
  'pages.notes.description': 'Здесь появится подборка конспектов уроков.',
  'pages.presentations.title': 'Презентации',
  'pages.presentations.description': 'Здесь появится подборка презентаций к занятиям.',
  'pages.programs.title': 'Рабочие программы',
  'pages.programs.description': 'Здесь появятся учебные планы и КТП.',

  'pages.home.subtitle': 'Методический онлайн-ресурс для учителей',
  'pages.home.toMaterials': 'Перейти к материалам',
  'pages.home.popular': 'Популярные разделы',
  'pages.home.materialsDesc': 'Всё для уроков и внеурочной деятельности',
  'pages.home.experienceDesc': 'Лучшие практики и советы коллег',
  'pages.home.newsDesc': 'Актуальные события и обновления',

  'pages.auth.password': 'Пароль',
  'pages.auth.showPassword': 'Показать пароль',
  'pages.auth.hidePassword': 'Скрыть пароль',

  'pages.login.title': 'Вход',
  'pages.login.submit': 'Войти',
  'pages.login.failed': 'Ошибка входа',
  'pages.login.noAccount': 'Нет аккаунта?',
  'pages.login.toRegister': 'Зарегистрироваться',

  'pages.register.title': 'Регистрация',
  'pages.register.lastName': 'Фамилия',
  'pages.register.firstName': 'Имя',
  'pages.register.patronymic': 'Отчество (опционально)',
  'pages.register.repeatPassword': 'Повторите пароль',
  'pages.register.submit': 'Создать аккаунт',
  'pages.register.failed': 'Ошибка регистрации',
  'pages.register.nameRequired': 'Заполните имя и фамилию',
  'pages.register.passwordShort': 'Пароль должен быть не короче 6 символов',
  'pages.register.mismatch': 'Пароли не совпадают',
  'pages.register.haveAccount': 'Уже есть аккаунт?',
  'pages.register.toLogin': 'Войти',

  'pages.news.sectionTitle': 'Образование — Inform.kz',
  'pages.news.sectionDescription': "Лента новостей раздела 'Образование' с inform.kz",
  'pages.news.loadFailed': 'Не удалось загрузить новости',
  'pages.news.openSource': 'Открыть на inform.kz →',
  'pages.news.unavailable': 'Источник новостей сейчас недоступен (inform.kz не отвечает или ограничил доступ). Попробуйте позже.',
  'pages.news.empty': 'Пока нет новостей',

  'pages.notFound.title': '404 — Страница не найдена',
  'pages.notFound.text': 'К сожалению, такой страницы нет. Возможно, ссылка устарела или была введена с ошибкой.',
  'pages.notFound.home': 'На главную',
  'pages.notFound.materials': 'К материалам',
}

export const en: Record<keyof typeof ru, string> = {
  'pages.crumb.notes': 'Lesson notes',
  'pages.crumb.presentations': 'Presentations',
  'pages.crumb.programs': 'Curricula',
  'pages.crumb.login': 'Sign in',
  'pages.breadcrumbs.label': 'Breadcrumbs',
  'pages.accountNav.label': 'Account navigation',

  'pages.comingSoon.badge': 'Soon',
  'pages.comingSoon.title': 'Section under development',

  'pages.confirm.title': 'Confirm the action',
  'pages.confirm.description': 'Are you sure you want to do this?',
  'pages.confirm.deleting': 'Deleting...',

  'pages.fileInput.choose': 'Choose a file',
  'pages.fileInput.clear': 'Clear',
  'pages.fileInput.size': '{n} KB',
  'pages.fileInput.empty': 'Not added, the file is empty: {names}',

  'pages.star.remove': 'Remove from saved',

  'pages.footer.contacts': 'Contact:',

  'pages.about.title': 'About',
  'pages.about.intro':
    'EduBase4Teachers is an online resource for teachers, students of teacher-training colleges and teaching methodologists. Our goal is to bring educators together and give them a convenient place to share experience and to store and use teaching materials.',
  'pages.about.findTitle': 'What you will find here:',
  'pages.about.find1': 'ready-made lesson notes, presentations and curricula;',
  'pages.about.find2': 'teaching guidelines;',
  'pages.about.find3': 'materials from educators across the country;',
  'pages.about.find4': 'a space to chat and share experience.',
  'pages.about.forTitle': 'Who it is for:',
  'pages.about.for1': 'school teachers of all subjects;',
  'pages.about.for2': 'students of teacher-training programs;',
  'pages.about.for3': 'methodologists and deputy heads;',
  'pages.about.for4': 'trainers on professional development courses.',
  'pages.about.missionTitle': 'Our mission',
  'pages.about.mission':
    'To help teachers save time on preparation and find new ideas for lessons, and to grow a professional community of educators.',

  'pages.best.title': 'Best practices',
  'pages.best.description': 'Collections of successful methods and case studies will appear here.',
  'pages.notes.title': 'Lesson notes',
  'pages.notes.description': 'A collection of lesson notes will appear here.',
  'pages.presentations.title': 'Presentations',
  'pages.presentations.description': 'A collection of lesson presentations will appear here.',
  'pages.programs.title': 'Curricula',
  'pages.programs.description': 'Syllabi and lesson plans will appear here.',

  'pages.home.subtitle': 'A teaching resource for teachers',
  'pages.home.toMaterials': 'Browse materials',
  'pages.home.popular': 'Popular sections',
  'pages.home.materialsDesc': 'Everything for lessons and extracurricular activities',
  'pages.home.experienceDesc': 'Best practices and advice from colleagues',
  'pages.home.newsDesc': 'Latest events and updates',

  'pages.auth.password': 'Password',
  'pages.auth.showPassword': 'Show password',
  'pages.auth.hidePassword': 'Hide password',

  'pages.login.title': 'Sign in',
  'pages.login.submit': 'Sign in',
  'pages.login.failed': 'Sign-in failed',
  'pages.login.noAccount': 'No account yet?',
  'pages.login.toRegister': 'Sign up',

  'pages.register.title': 'Sign up',
  'pages.register.lastName': 'Last name',
  'pages.register.firstName': 'First name',
  'pages.register.patronymic': 'Patronymic (optional)',
  'pages.register.repeatPassword': 'Repeat password',
  'pages.register.submit': 'Create account',
  'pages.register.failed': 'Sign-up failed',
  'pages.register.nameRequired': 'Enter your first and last name',
  'pages.register.passwordShort': 'Password must be at least 6 characters',
  'pages.register.mismatch': 'Passwords do not match',
  'pages.register.haveAccount': 'Already have an account?',
  'pages.register.toLogin': 'Sign in',

  'pages.news.sectionTitle': 'Education — Inform.kz',
  'pages.news.sectionDescription': "News feed from the 'Education' section of inform.kz",
  'pages.news.loadFailed': 'Could not load the news',
  'pages.news.openSource': 'Open on inform.kz →',
  'pages.news.unavailable': 'The news source is unavailable right now (inform.kz is not responding or has restricted access). Try again later.',
  'pages.news.empty': 'No news yet',

  'pages.notFound.title': '404 — Page not found',
  'pages.notFound.text': 'Sorry, there is no such page. The link may be outdated or mistyped.',
  'pages.notFound.home': 'Go home',
  'pages.notFound.materials': 'Browse materials',
}
