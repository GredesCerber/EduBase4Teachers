// The note of the demo build (src/demo). The ordinary build does not include it.
export const ru = {
  'demo.label': 'О демо',
  'demo.note': 'Это демо: люди и материалы выдуманы, а всё, что вы сделаете, остаётся в вашем браузере.',
  'demo.unsaved': 'Этот браузер не сохраняет изменения: они исчезнут, когда вы закроете или обновите страницу.',
  'demo.signIn': 'Войти как {name}',
  'demo.reset': 'Начать заново',
}
export const en: Record<keyof typeof ru, string> = {
  'demo.label': 'About the demo',
  'demo.note': 'This is a demo: the people and materials are made up, and everything you do stays in your browser.',
  'demo.unsaved': 'This browser does not keep the changes: they last until you close or reload the page.',
  'demo.signIn': 'Sign in as {name}',
  'demo.reset': 'Start over',
}
