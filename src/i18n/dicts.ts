import * as common from './dict/common'
import * as pages from './dict/pages'
import * as materials from './dict/materials'
import * as account from './dict/account'
import * as forum from './dict/forum'
import * as admin from './dict/admin'
import type { Lang } from './lang'

/** One dictionary module per area; each holds `ru` and `en` with the same keys. */
export const MODULES = { common, pages, materials, account, forum, admin }

const RU = { ...common.ru, ...pages.ru, ...materials.ru, ...account.ru, ...forum.ru, ...admin.ru }

export type TKey = keyof typeof RU

const EN: Record<TKey, string> = { ...common.en, ...pages.en, ...materials.en, ...account.en, ...forum.en, ...admin.en }

export const DICTS: Record<Lang, Record<TKey, string>> = { ru: RU, en: EN }
