import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { authLinkState, pageAfterAuth } from '@/auth/returnTo'
import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import { useI18n } from '@/i18n/I18nContext'

export default function Register() {
  const { register } = useAuth()
  const { t, errorText } = useI18n()
  const nav = useNavigate()
  const location = useLocation()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [patronymic, setPatronymic] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (!firstName.trim() || !lastName.trim()) {
        setError(t('pages.register.nameRequired'))
        setLoading(false)
        return
      }
      if (!password || password.length < 6) {
        setError(t('pages.register.passwordShort'))
        setLoading(false)
        return
      }
      if (password !== password2) {
        setError(t('pages.register.mismatch'))
        setLoading(false)
        return
      }
      const fullName = [lastName.trim(), firstName.trim(), patronymic.trim()].filter(Boolean).join(' ')
      await register(fullName, email, password)
      // "Back" must not open the form again
      nav(pageAfterAuth(location), { replace: true })
    } catch (e) {
      setError(errorText(e, 'pages.register.failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title={t('pages.register.title')}>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('pages.register.lastName')}</span>
            <input className="field" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">{t('pages.register.firstName')}</span>
            <input className="field" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">{t('pages.register.patronymic')}</span>
            <input className="field" autoComplete="additional-name" value={patronymic} onChange={(e) => setPatronymic(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="label">Email</span>
          <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div>
          <label htmlFor="password" className="label">{t('pages.auth.password')}</label>
          <PasswordInput id="password" autoComplete="new-password" value={password} onChange={setPassword} />
        </div>
        <div>
          <label htmlFor="password2" className="label">{t('pages.register.repeatPassword')}</label>
          <PasswordInput id="password2" autoComplete="new-password" value={password2} onChange={setPassword2} />
        </div>
        {error && <div role="alert" className="text-danger text-sm">{error}</div>}
        <button className="btn btn-primary min-h-12 w-full text-base" disabled={loading}>
          {t('pages.register.submit')}
        </button>
      </form>
      <p className="mt-5">{t('pages.register.haveAccount')} <Link to="/login" state={authLinkState(location)} className="link inline-block py-1.5 font-semibold">{t('pages.register.toLogin')}</Link></p>
    </AuthLayout>
  )
}
