import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { authLinkState, pageAfterAuth } from '@/auth/returnTo'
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
  const [showPwd, setShowPwd] = useState(false)
  const [showPwd2, setShowPwd2] = useState(false)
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
    <div className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-4">{t('pages.register.title')}</h1>
      <form onSubmit={onSubmit} className="space-y-3 bg-white border rounded-md p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <label className="block">
            <span className="block text-sm font-medium mb-1">{t('pages.register.lastName')}</span>
            <input className="border rounded-md p-2 w-full" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">{t('pages.register.firstName')}</span>
            <input className="border rounded-md p-2 w-full" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium mb-1">{t('pages.register.patronymic')}</span>
            <input className="border rounded-md p-2 w-full" autoComplete="additional-name" value={patronymic} onChange={(e) => setPatronymic(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="block text-sm font-medium mb-1">Email</span>
          <input className="border rounded-md p-2 w-full" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div>
          <label htmlFor="password" className="block text-sm font-medium mb-1">{t('pages.auth.password')}</label>
          <div className="relative">
            <input
              id="password"
              className="border rounded-md p-2 w-full pr-10"
              type={showPwd ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              aria-label={showPwd ? t('pages.auth.hidePassword') : t('pages.auth.showPassword')}
              className="absolute right-0 top-1/2 -translate-y-1/2 p-2.5 text-slate-500 hover:text-slate-700"
              onClick={() => setShowPwd((v) => !v)}
              tabIndex={0}
            >
              {showPwd ? (
                // eye-off icon
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M2.808 1.394a1 1 0 0 0-1.414 1.414l19.799 19.8a1 1 0 0 0 1.415-1.415l-3.232-3.232A12.27 12.27 0 0 0 21.8 12.73a1.3 1.3 0 0 0 0-1.46C20.09 8.22 16.5 4 12 4c-1.79 0-3.462.6-4.96 1.55L2.808 1.394ZM9.88 6.69A7.95 7.95 0 0 1 12 6c3.59 0 6.69 3.49 7.72 5-.
                  28.384-.362.756-.61 1.15-.335.5-.75.994-1.22 1.454L15.414 11.5a3.5 3.5 0 0 0-4.915-4.915l-.62-.62Z"/>
                </svg>
              ) : (
                // eye icon
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M12 5c-5 0-8.59 4.22-10.3 7.27a1.3 1.3 0 0 0 0 1.46C3.41 16.78 7 21 12 21s8.59-4.22 10.3-7.27a1.3 1.3 0 0 0 0-1.46C20.59 9.22 17 5 12 5Zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/>
                </svg>
              )}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="password2" className="block text-sm font-medium mb-1">{t('pages.register.repeatPassword')}</label>
          <div className="relative">
            <input
              id="password2"
              className="border rounded-md p-2 w-full pr-10"
              type={showPwd2 ? 'text' : 'password'}
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
            />
            <button
              type="button"
              aria-label={showPwd2 ? t('pages.auth.hidePassword') : t('pages.auth.showPassword')}
              className="absolute right-0 top-1/2 -translate-y-1/2 p-2.5 text-slate-500 hover:text-slate-700"
              onClick={() => setShowPwd2((v) => !v)}
              tabIndex={0}
            >
              {showPwd2 ? (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M2.808 1.394a1 1 0 0 0-1.414 1.414l19.799 19.8a1 1 0 0 0 1.415-1.415l-3.232-3.232A12.27 12.27 0 0 0 21.8 12.73a1.3 1.3 0 0 0 0-1.46C20.09 8.22 16.5 4 12 4c-1.79 0-3.462.6-4.96 1.55L2.808 1.394ZM9.88 6.69A7.95 7.95 0 0 1 12 6c3.59 0 6.69 3.49 7.72 5-.
                  28.384-.362.756-.61 1.15-.335.5-.75.994-1.22 1.454L15.414 11.5a3.5 3.5 0 0 0-4.915-4.915l-.62-.62Z"/>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M12 5c-5 0-8.59 4.22-10.3 7.27a1.3 1.3 0 0 0 0 1.46C3.41 16.78 7 21 12 21s8.59-4.22 10.3-7.27a1.3 1.3 0 0 0 0-1.46C20.59 9.22 17 5 12 5Zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/>
                </svg>
              )}
            </button>
          </div>
        </div>
        {error && <div role="alert" className="text-red-600 text-sm">{error}</div>}
        <button className={`btn ${loading ? 'bg-slate-300' : 'btn-primary'}`} disabled={loading}>
          {t('pages.register.submit')}
        </button>
      </form>
      <p className="text-sm mt-2">{t('pages.register.haveAccount')} <Link to="/login" state={authLinkState(location)} className="underline inline-block py-1.5">{t('pages.register.toLogin')}</Link></p>
    </div>
  )
}
