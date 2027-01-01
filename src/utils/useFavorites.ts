import { useEffect, useRef, useState } from 'react'
import { addFavorite, getFavoriteMaterials, removeFavorite } from '@/api/axios'
import { useAuth } from '@/auth/AuthContext'
import { useI18n } from '@/i18n/I18nContext'
import type { UserMaterial } from '@/types/material'

/** Saved materials of the signed-in user and the state of the "save" button for a material. */
export function useFavorites() {
  const { user } = useAuth()
  const { t } = useI18n()
  const userId = user?.id
  const [saved, setSaved] = useState<number[]>([])
  const pending = useRef(new Set<number>())

  useEffect(() => {
    if (!userId) {
      setSaved([])
      return
    }
    let ignore = false
    getFavoriteMaterials()
      .then((res) => {
        if (!ignore) setSaved((res.materials || []).map((m) => Number(m.id)))
      })
      .catch(() => {}) // the page works without the marks
    return () => { ignore = true }
  }, [userId])

  const toggle = async (id: number) => {
    // A second click before the reply would send the same request twice
    if (pending.current.has(id)) return
    pending.current.add(id)
    try {
      if (saved.includes(id)) {
        await removeFavorite(id)
        setSaved((prev) => prev.filter((x) => x !== id))
      } else {
        await addFavorite(id)
        setSaved((prev) => [id, ...prev])
      }
    } catch {
      // the mark stays as it was
    } finally {
      pending.current.delete(id)
    }
  }

  /** Props of the StarButton of a material. */
  return (m: UserMaterial) => {
    const id = Number(m.id)
    const active = saved.includes(id)
    return {
      active,
      title: !user ? t('materials.loginToSave') : active ? t('materials.removeFromFavorites') : t('materials.addToFavorites'),
      disabled: !user || m.authorId === user.id,
      onClick: () => void toggle(id),
    }
  }
}
