import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AccountHead from '@/components/AccountHead'
import ConfirmDialog from '@/components/ConfirmDialog'
import MaterialCard from '@/components/MaterialCard'
import MaterialDialog from '@/components/MaterialDialog'
import type { UserMaterial } from '@/types/material'
import { getFavoriteMaterials, removeFavorite as apiRemoveFavorite } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'
import { toMaterial } from '@/utils/material'

export default function SavedMaterials() {
  const { t, errorText } = useI18n()
  const [all, setAll] = useState<UserMaterial[] | null>(null)
  const [loadError, setLoadError] = useState<{ error: unknown } | null>(null)
  const [removeError, setRemoveError] = useState<{ error: unknown } | null>(null)
  const [pendingUnsaveId, setPendingUnsaveId] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    getFavoriteMaterials()
      .then((res) => setAll(res.materials.map(toMaterial)))
      .catch((error) => setLoadError({ error }))
  }, [])

  const confirmUnsave = async () => {
    if (pendingUnsaveId == null) return
    setRemoveError(null)
    try {
      await apiRemoveFavorite(Number(pendingUnsaveId))
      setAll((prev) => prev && prev.filter((x) => x.id !== pendingUnsaveId))
    } catch (error) {
      setRemoveError({ error })
    }
    setPendingUnsaveId(null)
  }

  const opened = all?.find((m) => m.id === openId)

  return (
    <>
      <AccountHead />
      <div className="wrap py-8 md:py-10">
        <h2 className="mb-6 text-3xl">{t('nav.saved')}</h2>
        {removeError && <p role="alert" className="mb-5 text-danger">{errorText(removeError.error, 'admin.actionFailed')}</p>}
        {loadError && <p role="alert" className="text-danger">{errorText(loadError.error, 'materials.loadError')}</p>}
        {!loadError && !all && <p role="status" className="text-soft">{t('common.loading')}</p>}
        {all?.length === 0 && (
          <div className="panel max-w-2xl">
            <p className="text-lg">{t('materials.savedEmpty')}</p>
            <Link to="/materials" className="btn btn-primary mt-5">{t('pages.home.toMaterials')}</Link>
          </div>
        )}
        <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 xl:grid-cols-5">
          {all?.map((m) => (
            <li key={m.id}>
              <MaterialCard
                material={m}
                onOpen={() => setOpenId(m.id)}
                star={{ active: true, title: t('materials.removeFromSaved'), onClick: () => setPendingUnsaveId(m.id) }}
              />
            </li>
          ))}
        </ul>
      </div>
      {opened && (
        <MaterialDialog
          material={opened}
          onClose={() => setOpenId(null)}
          onViewed={(id) => setAll((prev) => prev && prev.map((m) => (m.id === id ? { ...m, views: (m.views ?? 0) + 1 } : m)))}
        />
      )}
      <ConfirmDialog
        open={pendingUnsaveId !== null}
        title={t('materials.removeSavedTitle')}
        description={t('materials.removeSavedDesc')}
        confirmText={t('materials.remove')}
        cancelText={t('common.cancel')}
        onConfirm={confirmUnsave}
        onCancel={() => setPendingUnsaveId(null)}
      />
    </>
  )
}
