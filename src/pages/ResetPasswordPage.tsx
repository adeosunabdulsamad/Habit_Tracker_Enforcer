import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, KeyRound, MailCheck } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Button, Card, Input } from '../components/Primitives'
import { errorMessage } from '../lib/backend'
import { useApp } from '../state/AppData'

export function ResetPasswordPage() {
  const { resetPassword } = useApp()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const linkError = searchParams.get('error')
  const invalidLink = !token || Boolean(linkError)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!newPassword) {
      setError('Enter a new password.')
      return
    }
    if (newPassword.length < 8) {
      setError('Use at least 8 characters for your new password.')
      return
    }
    if (newPassword.length > 128) {
      setError('Use 128 characters or fewer for your new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Those passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await resetPassword(token, newPassword)
      setDone(true)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page reset-password-page">
      <div className="reset-password-layout">
        <Logo to="/" />
        <Card className="auth-card reset-password-card">
          <p className="section-kicker">Account recovery</p>
          {done ? (
            <>
              <div className="auth-notice" role="status">
                <span className="auth-notice-icon" aria-hidden="true">
                  <MailCheck size={18} />
                </span>
                <div>
                  <strong>Password updated</strong>
                  <p>
                    Your password has been changed and existing sessions were signed out. Sign in
                    with your new password.
                  </p>
                </div>
              </div>
              <a href="/" className="ui-button ui-button--primary auth-submit">
                <Check size={17} aria-hidden="true" />
                Back to sign in
              </a>
            </>
          ) : invalidLink ? (
            <>
              <h1 className="auth-form-title">Reset link unavailable</h1>
              <p className="auth-form-description">
                This password reset link is invalid or has expired. Request a new one to continue.
              </p>
              <div className="reset-password-actions">
                <Link to="/?forgot=1" className="ui-button ui-button--primary auth-submit">
                  Request a new link
                </Link>
                <Link to="/" className="ui-button ui-button--ghost auth-submit">
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to sign in
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1 className="auth-form-title">Choose a new password</h1>
              <p className="auth-form-description">
                Use at least 8 characters. Changing your password signs out existing sessions.
              </p>
              <form onSubmit={submit} className="auth-form">
                <div className="field-group">
                  <label htmlFor="new-password" className="field-label">New password</label>
                  <Input
                    id="new-password"
                    type="password"
                    className="field-control"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="confirm-password" className="field-label">
                    Confirm new password
                  </label>
                  <Input
                    id="confirm-password"
                    type="password"
                    className="field-control"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repeat your new password"
                    autoComplete="new-password"
                  />
                </div>
                {error ? <p role="alert" className="inline-error">{error}</p> : null}
                <Button variant="primary" type="submit" className="auth-submit" disabled={busy}>
                  <KeyRound size={17} aria-hidden="true" />
                  {busy ? 'Updating…' : 'Update password'}
                </Button>
                <Link to="/" className="ui-button ui-button--ghost auth-submit">
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to sign in
                </Link>
              </form>
            </>
          )}
        </Card>
        <p className="auth-privacy-note">
          Reset links are single-use and expire after 1 hour. Habit Enforcer never shows whether an
          email has an account.
        </p>
      </div>
    </main>
  )
}
