import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { adminApi } from './api/adminApi'

function passwordStrength(value) {
  const byteLength = new TextEncoder().encode(value).length
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/]
    .filter((pattern) => pattern.test(value)).length
  const score = (value.length >= 20 ? 1 : 0)
    + (value.length >= 28 ? 1 : 0)
    + (variety >= 3 ? 1 : 0)

  if (byteLength > 72) return { score: 0, label: 'The maximum is 72 UTF-8 bytes.' }
  if (!value.length || value.length < 20) return { score, label: 'At least 20 characters are required.' }
  if (score === 3) return { score, label: 'Strong length and character variety.' }
  if (score === 2) return { score, label: 'Good. Prefer a unique, longer passphrase.' }
  return { score, label: 'Meets the minimum. Consider a longer unique passphrase.' }
}

export default function AdminPasswordRecovery({ mode }) {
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
      forgot: 'Forgot administrator password | SBH',
      'check-email': 'Check your email | SBH',
      reset: 'Reset administrator password | SBH',
      success: 'Password reset complete | SBH',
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
  }, [mode])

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
      setError('Your new password must contain at least 20 characters and no more than 72 UTF-8 bytes.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    if (!resetToken.current) {
      setTokenStatus('missing')
      setError('This reset link is invalid or expired. Request a new link.')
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

  const strength = passwordStrength(newPassword)

  if (mode === 'check-email') {
    return (
      <main className="admin-shell">
        <a className="admin-back-link" href="/admin/login"><ArrowLeft /> Back to sign in</a>
        <section className="admin-panel" aria-labelledby="recovery-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">SBH administrator</p>
          <h1 id="recovery-title">Check your email</h1>
          <p className="admin-intro">If an active administrator account matches that address and email delivery succeeds, you’ll receive a password reset link. Check your spam folder too. The link expires after 15 minutes and can only be used once.</p>
          <a className="button" href="/admin/forgot-password">Try another address</a>
        </section>
      </main>
    )
  }

  if (mode === 'success') {
    return (
      <main className="admin-shell">
        <a className="admin-back-link" href="/admin/login"><ArrowLeft /> Back to sign in</a>
        <section className="admin-panel" aria-labelledby="recovery-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">SBH administrator</p>
          <h1 id="recovery-title">Password reset complete</h1>
          <p className="admin-success" role="status">Your password was updated and existing administrator sessions were revoked. Sign in using your new password.</p>
          <a className="button" href="/admin/login">Sign in</a>
        </section>
      </main>
    )
  }

  return (
    <main className="admin-shell">
      <a className="admin-back-link" href="/admin/login"><ArrowLeft /> Back to sign in</a>
      <section className="admin-panel" aria-labelledby="recovery-title">
        <div className="admin-heading-icon"><ShieldCheck /></div>
        <p className="eyebrow">SBH administrator</p>
        <h1 id="recovery-title">{mode === 'forgot' ? 'Forgot password?' : 'Set a new password'}</h1>
        {mode === 'forgot' ? (
          <>
            <p className="admin-intro">Enter your administrator email. If it matches an active account, we’ll send a reset link when email delivery is available.</p>
            <form className="admin-form" onSubmit={submitForgotRequest}>
              <label htmlFor="recovery-email">Administrator email</label>
              <input id="recovery-email" type="email" autoComplete="username" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required />
              <button className="button" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            </form>
          </>
        ) : tokenStatus === 'checking' ? (
          <p className="admin-status" role="status">Checking reset link…</p>
        ) : tokenStatus === 'missing' ? (
          <div className="admin-recovery-message">
            <p className="admin-error" role="alert">This reset link is invalid or expired. Request a new link to continue.</p>
            <a className="button" href="/admin/forgot-password">Request a new link</a>
          </div>
        ) : (
          <>
            <p className="admin-intro">Choose a unique password of at least 20 characters and no more than 72 UTF-8 bytes. Your password is hashed before it is stored.</p>
            <form className="admin-form" onSubmit={submitReset}>
              <label htmlFor="new-admin-password">New password</label>
              <div className="password-field">
                <input id="new-admin-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={20} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
                <button className="password-visibility" type="button" aria-label={showPassword ? 'Hide new password' : 'Show new password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <div className="admin-password-strength" aria-live="polite">
                <meter min="0" max="3" value={strength.score} aria-label={`Password strength: ${strength.label}`} />
                <span>{strength.label}</span>
              </div>
              <label htmlFor="confirm-admin-password">Confirm new password</label>
              <div className="password-field">
                <input id="confirm-admin-password" type={showConfirmation ? 'text' : 'password'} autoComplete="new-password" minLength={20} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                <button className="password-visibility" type="button" aria-label={showConfirmation ? 'Hide confirmation' : 'Show confirmation'} aria-pressed={showConfirmation} onClick={() => setShowConfirmation((visible) => !visible)}>
                  {showConfirmation ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <button className="button" type="submit" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</button>
            </form>
          </>
        )}
        {error && <p className="admin-error" role="alert">{error}</p>}
      </section>
    </main>
  )
}
