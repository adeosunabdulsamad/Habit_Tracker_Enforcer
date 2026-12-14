import { useState } from 'react'
import { ArrowRight, Check, Flame, ShieldAlert, Target } from 'lucide-react'
import { errorMessage } from '../lib/backend'
import { useApp } from '../state/AppData'
import { Logo } from '../components/Logo'
import { cn, btnPrimary, btnSecondary, inputClass, labelClass } from '../lib/ui'

const FEATURES = [
  {
    icon: Target,
    title: 'Sign a real contract',
    body: 'Every commitment gets a schedule and a stake. No vague intentions, no guilt-free ghosting.',
  },
  {
    icon: Flame,
    title: 'Earn integrity',
    body: 'Check-ins build points and streaks. Missed days become breaches, not blank calendar squares.',
  },
  {
    icon: ShieldAlert,
    title: 'Face the Enforcer',
    body: 'Too many unresolved breaches and the app locks until you serve a penance. The tracker has teeth.',
  },
]

export function AuthPage() {
  const { signIn, signUp, enterDemo, bootError } = useApp()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [demoBusy, setDemoBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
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

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden border-b border-line p-6 sm:p-10 lg:border-b-0 lg:border-r lg:p-14">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 top-1/3 size-[34rem] rounded-full bg-lime/[0.06] blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 bottom-0 size-80 rounded-full bg-rose/[0.05] blur-3xl"
        />

        <div className="relative">
          <Logo to="/" />
        </div>

        <div className="relative mt-14 max-w-2xl lg:mt-0">
          <p className="mb-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-lime">
            <span className="size-1.5 rounded-full bg-lime" />
            The habit tracker with teeth
          </p>
          <h1 className="font-display text-[clamp(3.2rem,7vw,6.5rem)] leading-[0.9] tracking-tight text-bone">
            Discipline needs
            <br />
            <span className="italic text-lime">a witness.</span>
          </h1>
          <p className="mt-7 max-w-lg text-[15px] leading-relaxed text-muted">
            Habit Enforcer is not another gentle streak counter. It is a contract: you choose the
            commitments, the schedule, and the stake — then it holds you to them.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="border-t border-line pt-4">
                <feature.icon size={17} className="text-lime" />
                <h2 className="mt-3 font-display text-xl leading-tight text-bone">{feature.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mt-12 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted lg:mt-0">
          <span>Built with AWS Amplify Gen 3</span>
          <span className="hidden sm:inline">·</span>
          <span>Amplify Your Ideas 2026</span>
          <span className="hidden sm:inline">·</span>
          <span>Free-tier, live, and a little mean</span>
        </div>
      </section>

      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-line bg-coal p-6 shadow-2xl sm:p-8">
            <p className={labelClass}>Enter the contract</p>
            <h2 className="mt-2 font-display text-4xl leading-none text-bone">
              {mode === 'signin' ? 'Welcome back.' : 'Make it official.'}
            </h2>

            <button
              type="button"
              onClick={startDemo}
              disabled={demoBusy || busy}
              className={cn(btnSecondary, 'mt-6 w-full justify-between border-lime/40 text-lime hover:bg-lime/5')}
            >
              <span>{demoBusy ? 'Building your demo…' : 'Enter the demo'}</span>
              <ArrowRight size={15} />
            </button>
            <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
              No email required. Loaded with a live streak, one planned skip, and two breaches waiting
              for you.
            </p>

            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                or use your own account
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-line p-1">
              {(['signin', 'signup'] as const).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => {
                    setMode(entry)
                    setError(null)
                  }}
                  className={cn(
                    'rounded-full px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] transition',
                    mode === entry ? 'bg-bone text-ink' : 'text-muted hover:text-bone',
                  )}
                >
                  {entry === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'signup' ? (
                <div>
                  <label htmlFor="name" className={labelClass}>
                    What should we call you?
                  </label>
                  <input
                    id="name"
                    className={cn(inputClass, 'mt-2')}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ada"
                    autoComplete="name"
                  />
                </div>
              ) : null}
              <div>
                <label htmlFor="email" className={labelClass}>
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className={cn(inputClass, 'mt-2')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
              <div>
                <label htmlFor="password" className={labelClass}>
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  className={cn(inputClass, 'mt-2')}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
              </div>

              {error ?? bootError ? (
                <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">
                  {error ?? bootError}
                </p>
              ) : null}

              <button type="submit" className={cn(btnPrimary, 'w-full')} disabled={busy || demoBusy}>
                <Check size={15} />
                {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create my contract'}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
            Email verification is off for this build, so you can start immediately. Data is private to
            your account.
          </p>
        </div>
      </section>
    </div>
  )
}
