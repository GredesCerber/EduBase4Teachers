import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { authLinkState, pageAfterAuth } from '@/auth/returnTo'
import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import { useI18n } from '@/i18n/I18nContext'

export default function Login() {
  const { login } = useAuth()
  const { t, errorText } = useI18n()
  const nav = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email, password)
      // "Back" must not open the form again
      nav(pageAfterAuth(location), { replace: true })
    } catch (e) {
      setError(errorText(e, 'pages.login.failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('pages.login.title')}>
      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block">
          <span className="label">Email</span>
          <input className="field" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div>
          <label htmlFor="password" className="label">{t('pages.auth.password')}</label>
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} />
        </div>
        {error && <div role="alert" className="text-danger text-sm">{error}</div>}
        <button className="btn btn-primary min-h-12 w-full text-base" disabled={loading}>
          {t('pages.login.submit')}
        </button>
      </form>
      <p className="mt-5">{t('pages.login.noAccount')} <Link to="/register" state={authLinkState(location)} className="link inline-block py-1.5 font-semibold">{t('pages.login.toRegister')}</Link></p>
    </AuthLayout>
  )
}
