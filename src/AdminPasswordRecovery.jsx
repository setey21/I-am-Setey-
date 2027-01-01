import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { adminApi } from './api/adminApi'
import { useLanguage } from './i18n/language'
import { LanguageSelector } from './i18n/LanguageContext'

function passwordStrength(value, copy) {
  const byteLength = new TextEncoder().encode(value).length
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/]
    .filter((pattern) => pattern.test(value)).length
  const score = (value.length >= 20 ? 1 : 0)
    + (value.length >= 28 ? 1 : 0)
    + (variety >= 3 ? 1 : 0)

  if (byteLength > 72) return { score: 0, label: copy.maxBytes }
  if (!value.length || value.length < 20) return { score, label: copy.minLength }
  if (score === 3) return { score, label: copy.strong }
  if (score === 2) return { score, label: copy.good }
  return { score, label: copy.meets }
}

export default function AdminPasswordRecovery({ mode }) {
  const { language, setLanguage, t } = useLanguage()
  const copy = t.pages.recovery
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tokenStatus, setTokenStatus] = useState('checking')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const resetToken = useRef('')
  const tokenInitialized = useRef(false)

  useEffect(() => {
    const titles = {
      forgot: `${copy.forgotTitle} | SBH`,
      'check-email': `${copy.checkEmailTitle} | SBH`,
      reset: `${copy.resetPassword} | SBH`,
      success: `${copy.successTitle} | SBH`,
    }
    document.title = titles[mode] || 'SBH administrator'

    if (mode !== 'reset' || tokenInitialized.current) return undefined
    tokenInitialized.current = true
    const url = new URL(window.location.href)
    resetToken.current = url.searchParams.get('token') || ''
    if (url.searchParams.has('token')) {
      url.searchParams.delete('token')
      window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`)
    }
    setTokenStatus(resetToken.current ? 'ready' : 'missing')
    return undefined
  }, [mode, copy.checkEmailTitle, copy.forgotTitle, copy.resetPassword, copy.successTitle])

  const submitForgotRequest = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await adminApi.forgotPassword(email.trim())
      window.location.assign('/admin/check-email')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const submitReset = async (event) => {
    event.preventDefault()
    setError('')
    if (newPassword.length < 20 || new TextEncoder().encode(newPassword).length > 72) {
      setError(copy.passwordLengthError)
      return
    }
    if (newPassword !== confirmPassword) {
      setError(copy.passwordMismatch)
      return
    }
    if (!resetToken.current) {
      setTokenStatus('missing')
      setError(copy.invalidLink)
      return
    }

    setBusy(true)
    try {
      await adminApi.resetPassword(resetToken.current, newPassword)
      setNewPassword('')
      setConfirmPassword('')
      resetToken.current = ''
      window.location.replace('/admin/reset-success')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const strength = passwordStrength(newPassword, copy)

  if (mode === 'check-email') {
    return (
      <main className="admin-shell">
        <LanguageSelector className="language-switch admin-recovery-language" language={language} setLanguage={setLanguage} labels={t.language} />
        <a className="admin-back-link" href="/admin/login"><ArrowLeft /> {copy.back}</a>
        <section className="admin-panel" aria-labelledby="recovery-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">{copy.brand}</p>
          <h1 id="recovery-title">{copy.checkEmailTitle}</h1>
          <p className="admin-intro">{copy.checkEmailDescription}</p>
          <a className="button" href="/admin/forgot-password">{copy.tryAnother}</a>
        </section>
      </main>
    )
  }

  if (mode === 'success') {
    return (
      <main className="admin-shell">
        <LanguageSelector className="language-switch admin-recovery-language" language={language} setLanguage={setLanguage} labels={t.language} />
        <a className="admin-back-link" href="/admin/login"><ArrowLeft /> {copy.back}</a>
        <section className="admin-panel" aria-labelledby="recovery-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">{copy.brand}</p>
          <h1 id="recovery-title">{copy.successTitle}</h1>
          <p className="admin-success" role="status">{copy.successDescription}</p>
          <a className="button" href="/admin/login">{copy.signIn}</a>
        </section>
      </main>
    )
  }

  return (
    <main className="admin-shell">
      <LanguageSelector className="language-switch admin-recovery-language" language={language} setLanguage={setLanguage} labels={t.language} />
      <a className="admin-back-link" href="/admin/login"><ArrowLeft /> {copy.back}</a>
      <section className="admin-panel" aria-labelledby="recovery-title">
        <div className="admin-heading-icon"><ShieldCheck /></div>
        <p className="eyebrow">{copy.brand}</p>
        <h1 id="recovery-title">{mode === 'forgot' ? copy.forgotTitle : copy.newPasswordTitle}</h1>
        {mode === 'forgot' ? (
          <>
            <p className="admin-intro">{copy.forgotDescription}</p>
            <form className="admin-form" onSubmit={submitForgotRequest}>
              <label htmlFor="recovery-email">{copy.emailLabel}</label>
              <input id="recovery-email" type="email" autoComplete="username" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
              <button className="button" type="submit" disabled={busy}>{busy ? copy.sending : copy.sendLink}</button>
            </form>
          </>
        ) : tokenStatus === 'checking' ? (
          <p className="admin-status" role="status">{copy.checking}</p>
        ) : tokenStatus === 'missing' ? (
          <div className="admin-recovery-message">
            <p className="admin-error" role="alert">{copy.invalidLink}</p>
            <a className="button" href="/admin/forgot-password">{copy.requestLink}</a>
          </div>
        ) : (
          <>
            <p className="admin-intro">{copy.passwordDescription}</p>
            <form className="admin-form" onSubmit={submitReset}>
              <label htmlFor="new-admin-password">{copy.newPassword}</label>
              <div className="password-field">
                <input id="new-admin-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={20} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
                <button className="password-visibility" type="button" aria-label={showPassword ? copy.hidePassword : copy.showPassword} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <div className="admin-password-strength" aria-live="polite">
                <meter min="0" max="3" value={strength.score} aria-label={`Password strength: ${strength.label}`} />
                <span>{strength.label}</span>
              </div>
              <label htmlFor="confirm-admin-password">{copy.confirmPassword}</label>
              <div className="password-field">
                <input id="confirm-admin-password" type={showConfirmation ? 'text' : 'password'} autoComplete="new-password" minLength={20} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                <button className="password-visibility" type="button" aria-label={showConfirmation ? copy.hideConfirmation : copy.showConfirmation} aria-pressed={showConfirmation} onClick={() => setShowConfirmation((visible) => !visible)}>
                  {showConfirmation ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <button className="button" type="submit" disabled={busy}>{busy ? copy.resetting : copy.resetPassword}</button>
            </form>
          </>
        )}
        {error && <p className="admin-error" role="alert">{error}</p>}
      </section>
    </main>
  )
}
