import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { useI18n } from '@/i18n/I18nContext'

export default function AdminRoute() {
  const { user, loading } = useAuth()
  const { t } = useI18n()
  if (loading) return <div className="p-4">{t('common.loading')}</div>
  if (!user || !user.is_admin) return <Navigate to="/" replace />
  return <Outlet />
}
