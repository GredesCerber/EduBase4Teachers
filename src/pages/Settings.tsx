import { useEffect, useState } from 'react'
import AccountHead from '@/components/AccountHead'
import PasswordInput from '@/components/PasswordInput'
import Section from '@/components/Section'
import { useAuth } from '@/auth/AuthContext'
import { api } from '@/api/axios'
import { useI18n } from '@/i18n/I18nContext'

export default function Settings() {
  const { user, setUser } = useAuth()
  const { t, errorText } = useI18n()
  const [lastName, setLastName] = useState('')
  const [firstName, setFirstName] = useState('')
  const [patronymic, setPatronymic] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changing, setChanging] = useState(false)

  useEffect(() => {
    if (!user) return
    setEmail(user.email)
    // split name "Last First Patronymic"
    const parts = (user.name || '').trim().split(/\s+/)
    setLastName(parts[0] || '')
    setFirstName(parts[1] || '')
    setPatronymic(parts.slice(2).join(' ') || '')
  }, [user])

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    setErr(null)
    if (!lastName.trim() || !firstName.trim()) {
      setErr(t('account.settings.nameRequired'))
      return
    }
    try {
      setSaving(true)
      const name = [lastName.trim(), firstName.trim(), patronymic.trim()].filter(Boolean).join(' ')
      const res = await api.put('/auth/profile', { name, email })
      if (res.data?.user) setUser(res.data.user)
      setMsg(t('account.settings.profileSaved'))
    } catch (e) {
      setErr(errorText(e, 'account.settings.profileError'))
    } finally {
      setSaving(false)
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    setErr(null)
    if (!currentPassword) return setErr(t('account.settings.currentRequired'))
    if (newPassword.length < 6) return setErr(t('account.settings.tooShort'))
    if (newPassword !== confirmPassword) return setErr(t('account.settings.mismatch'))
    try {
      setChanging(true)
      await api.post('/auth/change-password', { currentPassword, newPassword })
      setMsg(t('account.settings.passwordChanged'))
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (e) {
      setErr(errorText(e, 'account.settings.passwordError'))
    } finally {
      setChanging(false)
    }
  }

  return (
    <>
      <AccountHead />
      <div className="wrap grid items-start gap-6 py-8 md:py-10 lg:grid-cols-2">
        <Section title={t('account.settings.profileTitle')} description={t('account.settings.profileDesc')}>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">{t('account.settings.lastName')}</span>
                <input className="field" value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </label>
              <label className="block">
                <span className="label">{t('account.settings.firstName')}</span>
                <input className="field" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </label>
              <label className="block">
                <span className="label">{t('account.settings.patronymic')}</span>
                <input className="field" value={patronymic} onChange={(e) => setPatronymic(e.target.value)} />
              </label>
            </div>
            <label className="block">
              <span className="label">{t('account.settings.email')}</span>
              <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <div className="flex items-center justify-end gap-3 pt-2">
              {msg && <span className="text-sm text-ok mr-auto">{msg}</span>}
              {err && <span className="text-sm text-danger mr-auto">{err}</span>}
              <button disabled={saving} className="btn btn-primary">{t('common.save')}</button>
            </div>
          </form>
        </Section>

        <Section title={t('account.settings.passwordTitle')} description={t('account.settings.passwordDesc')}>
          <form onSubmit={changePassword} className="space-y-4">
            <label className="block">
              <span className="label">{t('account.settings.currentPassword')}</span>
              <PasswordInput autoComplete="current-password" value={currentPassword} onChange={setCurrentPassword} />
            </label>
            <label className="block">
              <span className="label">{t('account.settings.newPassword')}</span>
              <PasswordInput autoComplete="new-password" value={newPassword} onChange={setNewPassword} />
            </label>
            <label className="block">
              <span className="label">{t('account.settings.repeatPassword')}</span>
              <PasswordInput autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} />
            </label>
            <div className="flex items-center justify-end gap-3 pt-2">
              {msg && <span className="text-sm text-ok mr-auto">{msg}</span>}
              {err && <span className="text-sm text-danger mr-auto">{err}</span>}
              <button disabled={changing} className="btn btn-primary">{t('account.settings.changePassword')}</button>
            </div>
          </form>
        </Section>
      </div>
    </>
  )
}
