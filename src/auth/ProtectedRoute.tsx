import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { authLinkState } from '@/auth/returnTo'
import { useI18n } from '@/i18n/I18nContext'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  if (loading) return <div className="p-4">{t('common.loading')}</div>
  if (!user) return <Navigate to="/login" replace state={authLinkState(location)} />
  return <Outlet />
}
