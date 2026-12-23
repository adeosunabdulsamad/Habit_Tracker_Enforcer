import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Flame, Mail, ShieldAlert, Target } from 'lucide-react'
import { errorMessage } from '../lib/backend'
import { useApp } from '../state/AppData'
import { Logo } from '../components/Logo'
import { Button, Card, Input } from '../components/Primitives'

const FEATURES = [
  {
    icon: Target,
    title: 'Make a specific commitment',
    body: 'Set the days and the stake before you begin.',
  },
  {
    icon: Flame,
    title: 'Keep an honest record',
    body: 'Check-ins, skips, and missed days stay visible.',
  },
  {
    icon: ShieldAlert,
    title: 'Know the consequence',
    body: 'Choose how many open breaches your contract allows.',
  },
]

type AuthMode = 'signin' | 'signup' | 'forgot'

export function AuthPage() {
  const { signIn, signUp, requestPasswordReset, enterDemo, bootError } = useApp()
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<AuthMode>(() =>
    searchParams.get('forgot') === '1' ? 'forgot' : 'signin',
  )
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setError(null)
    setResetSent(false)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Enter the email for your account.')
        return
      }
      setBusy(true)
      try {
        await requestPasswordReset(email)
        setResetSent(true)
      } catch (caught) {
        setError(errorMessage(caught))
      } finally {
        setBusy(false)
      }
      return
    }
    if (!email.trim() || !password) {
      setError('Email and password are required.')
      return
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Tell the Enforcer what to call you.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'signin') await signIn(email, password)
      else await signUp(name, email, password)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const startDemo = async () => {
    setError(null)
    setDemoBusy(true)
    try {
      await enterDemo()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setDemoBusy(false)
    }
  }

  const title =
    mode === 'signin'
      ? 'Welcome back'
      : mode === 'signup'
        ? 'Create your account'
        : 'Reset your password'
  const description =
    mode === 'signin'
      ? 'Sign in to review today’s commitments.'
      : mode === 'signup'
        ? 'Start with a name, email, and password.'
        : 'Enter your account email and we’ll send a one-time reset link.'
  const submitLabel = busy
    ? mode === 'forgot'
      ? 'Sending…'
      : 'Working…'
    : mode === 'signin'
      ? 'Sign in'
      : mode === 'signup'
        ? 'Create account'
        : 'Send reset link'

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-intro" aria-labelledby="auth-intro-title">
          <Logo to="/" />
          <div className="auth-intro-copy">
            <p className="page-kicker">A practice, made visible</p>
            <h1 id="auth-intro-title">Build habits you can stand behind.</h1>
            <p className="auth-intro-description">
              Habit Enforcer turns intentions into commitments with a clear schedule, an honest
              record, and consequences you choose.
            </p>
            <ul className="auth-feature-list">
              {FEATURES.map((feature) => (
                <li key={feature.title}>
                  <span className="auth-feature-icon"><feature.icon size={18} aria-hidden="true" /></span>
                  <span>
                    <strong>{feature.title}</strong>
                    <span>{feature.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="auth-footnote">Private by account · Built with AWS Amplify Gen 3</p>
        </section>

        <section className="auth-form-region" aria-labelledby="auth-form-title">
          <Card className="auth-card">
            <p className="section-kicker">Your account</p>
            <h2 id="auth-form-title" className="auth-form-title">
              {title}
            </h2>
            <p className="auth-form-description">{description}</p>

            {mode !== 'forgot' ? (
              <>
                <Button
                  variant="secondary"
                  type="button"
                  onClick={startDemo}
                  disabled={demoBusy || busy}
                  className="auth-demo-button"
                >
                  <span>{demoBusy ? 'Preparing demo…' : 'Explore the demo'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Button>
                <p className="auth-demo-note">
                  No email needed. The demo opens with a sample record and unresolved breaches.
                </p>

                <div className="auth-divider"><span>or use your account</span></div>

                <div className="auth-mode-tabs" role="group" aria-label="Account action">
                  {(['signin', 'signup'] as const).map((entry) => (
                    <Button
                      key={entry}
                      variant={mode === entry ? 'primary' : 'secondary'}
                      type="button"
                      aria-pressed={mode === entry}
                      onClick={() => switchMode(entry)}
                    >
                      {entry === 'signin' ? 'Sign in' : 'Create account'}
                    </Button>
                  ))}
                </div>
              </>
            ) : null}

            {mode === 'forgot' && resetSent ? (
              <>
                <div className="auth-notice" role="status">
                  <span className="auth-notice-icon" aria-hidden="true">
                    <Mail size={18} />
                  </span>
                  <div>
                    <strong>Check your email</strong>
                    <p>
                      If an account exists for {email.trim()}, we sent a password reset link. It
                      expires in 1 hour.
                    </p>
                  </div>
                </div>
                <Button
                  variant="primary"
                  type="button"
                  className="auth-submit"
                  onClick={() => switchMode('signin')}
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  Back to sign in
                </Button>
              </>
            ) : (
              <form onSubmit={submit} className="auth-form">
                {mode === 'signup' ? (
                  <div className="field-group">
                    <label htmlFor="name" className="field-label">Display name</label>
                    <Input
                      id="name"
                      className="field-control"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                    />
                  </div>
                ) : null}
                <div className="field-group">
                  <label htmlFor="email" className="field-label">Email</label>
                  <Input
                    id="email"
                    type="email"
                    className="field-control"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
                {mode !== 'forgot' ? (
                  <div className="field-group">
                    <label htmlFor="password" className="field-label">Password</label>
                    <Input
                      id="password"
                      type="password"
                      className="field-control"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="At least 8 characters"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    />
                  </div>
                ) : null}
                {mode === 'signin' ? (
                  <Button
                    variant="ghost"
                    type="button"
                    className="auth-forgot-link"
                    onClick={() => switchMode('forgot')}
                  >
                    Forgot password?
                  </Button>
                ) : null}

                {error ?? bootError ? (
                  <p role="alert" className="inline-error">{error ?? bootError}</p>
                ) : null}

                <Button variant="primary" type="submit" className="auth-submit" disabled={busy || demoBusy}>
                  {mode === 'forgot' ? (
                    <Mail size={17} aria-hidden="true" />
                  ) : (
                    <Check size={17} aria-hidden="true" />
                  )}
                  {submitLabel}
                </Button>
                {mode === 'forgot' ? (
                  <Button
                    variant="ghost"
                    type="button"
                    className="auth-submit"
                    onClick={() => switchMode('signin')}
                    disabled={busy}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Back to sign in
                  </Button>
                ) : null}
              </form>
            )}
          </Card>
          <p className="auth-privacy-note">
            Email verification is off for this build. Your record is private to your account.
          </p>
        </section>
      </div>
    </main>
  )
}
