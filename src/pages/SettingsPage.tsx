import { useEffect, useState } from 'react'
import { Check, LogOut, ShieldAlert, Trash2 } from 'lucide-react'
import { Modal } from '../components/Modal'
import { errorMessage } from '../lib/backend'
import { ENFORCEMENT } from '../lib/enforcement'
import { cn, btnGhost, btnPrimary, btnSecondary, cardClass, inputClass, labelClass } from '../lib/ui'
import { useApp } from '../state/AppData'
import type { EnforcementLevel } from '../lib/types'

export function SettingsPage() {
  const { profile, user, habits, strikes, saveProfile, signOut, clearAllData } = useApp()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [nameSaved, setNameSaved] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [levelBusy, setLevelBusy] = useState<EnforcementLevel | null>(null)
  const [levelError, setLevelError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState<string | null>(null)

  useEffect(() => {
    setName(profile?.display_name ?? '')
  }, [profile?.display_name])

  const openBreaches = strikes.filter((strike) => !strike.resolved).length
  const level = profile?.enforcement_level ?? 'strict'

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault()
    setNameError(null)
    setNameSaved(false)
    if (!name.trim()) {
      setNameError('A name is required.')
      return
    }
    setSavingName(true)
    try {
      await saveProfile({ display_name: name.trim() })
      setNameSaved(true)
    } catch (caught) {
      setNameError(errorMessage(caught))
    } finally {
      setSavingName(false)
    }
  }

  const changeLevel = async (next: EnforcementLevel) => {
    if (next === level) return
    setLevelError(null)
    setLevelBusy(next)
    try {
      await saveProfile({ enforcement_level: next })
    } catch (caught) {
      setLevelError(errorMessage(caught))
    } finally {
      setLevelBusy(null)
    }
  }

  const clearData = async () => {
    setClearError(null)
    setClearing(true)
    try {
      await clearAllData()
      setConfirmOpen(false)
    } catch (caught) {
      setClearError(errorMessage(caught))
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">The fine print</p>
        <h1 className="mt-2 font-display text-[clamp(2.8rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-bone">
          Settings<span className="italic text-lime">.</span>
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Change the terms, change the pressure, or walk away. The record stays until you delete it.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={cn(cardClass, 'p-5 sm:p-6')}>
          <h2 className="font-display text-2xl leading-none text-bone">Identity</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The name the Enforcer uses. Your email is the account key.
          </p>
          <form onSubmit={saveName} className="mt-5 space-y-4">
            <div>
              <label htmlFor="display-name" className={labelClass}>
                Display name
              </label>
              <input
                id="display-name"
                className={cn(inputClass, 'mt-2')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
              />
            </div>
            <div>
              <p className={labelClass}>Email</p>
              <p className="mt-2 rounded-xl border border-line bg-ink px-4 py-3 text-sm text-muted">
                {user?.email ?? '—'}
              </p>
            </div>
            {nameError ? <p className="text-xs text-rose">{nameError}</p> : null}
            <div className="flex items-center gap-3">
              <button type="submit" className={btnPrimary} disabled={savingName}>
                <Check size={14} /> {savingName ? 'Saving…' : 'Save name'}
              </button>
              {nameSaved ? (
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-lime">
                  Saved
                </span>
              ) : null}
            </div>
          </form>
        </section>

        <section className={cn(cardClass, 'p-5 sm:p-6')}>
          <h2 className="font-display text-2xl leading-none text-bone">Account</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Signing out is always allowed. Signing back in returns you to whatever the record says.
          </p>
          <button type="button" onClick={signOut} className={cn(btnSecondary, 'mt-5')}>
            <LogOut size={14} /> Sign out
          </button>
          <div className="mt-6 border-t border-line pt-5">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-rose">
              <ShieldAlert size={12} /> Danger zone
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Delete every commitment, check-in, and breach. Your account stays; the record does not.
            </p>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-rose/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-rose transition hover:bg-rose/10"
            >
              <Trash2 size={13} /> Delete all data
            </button>
          </div>
        </section>
      </div>

      <section className={cn(cardClass, 'p-5 sm:p-6')}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl leading-none text-bone">Enforcement level</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            {openBreaches} open {openBreaches === 1 ? 'breach' : 'breaches'}
          </span>
        </div>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted">
          The level sets how many unresolved breaches the Enforcer tolerates before it locks the app.
          Tightening the terms applies immediately — with open breaches, it can lock you out on the
          spot.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {(Object.keys(ENFORCEMENT) as EnforcementLevel[]).map((entry) => {
            const config = ENFORCEMENT[entry]
            const active = entry === level
            return (
              <button
                key={entry}
                type="button"
                onClick={() => changeLevel(entry)}
                disabled={levelBusy !== null}
                className={cn(
                  'rounded-2xl border p-4 text-left transition disabled:opacity-60',
                  active
                    ? 'border-lime bg-lime/[0.06]'
                    : 'border-line bg-ink/40 hover:border-bone/30',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl leading-none text-bone">{config.label}</span>
                  {active ? <Check size={16} className="text-lime" /> : null}
                </div>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  {levelBusy === entry ? 'Applying…' : config.blurb}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-muted">{config.detail}</p>
              </button>
            )
          })}
        </div>
        {levelError ? <p className="mt-3 text-xs text-rose">{levelError}</p> : null}
      </section>

      <section className={cn(cardClass, 'p-5 sm:p-6')}>
        <h2 className="font-display text-2xl leading-none text-bone">How this is built</h2>
        <div className="mt-4 grid gap-4 text-xs leading-relaxed text-muted sm:grid-cols-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone">Amplify Gen 3</p>
            <p className="mt-1.5">
              A Vite + React frontend deployed by Amplify, with an Amplify-managed Postgres backend
              and email/password sign-in.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone">Private by design</p>
            <p className="mt-1.5">
              Row-level security on every table: a signed-in user can only read and write rows they
              own. The publishable key is the only credential in the browser.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone">The record</p>
            <p className="mt-1.5">
              Integrity is derived from check-ins and breaches, so the score can always be audited.
              No hidden state, no separate ledger to trust.
            </p>
          </div>
        </div>
        <p className="mt-5 border-t border-line pt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
          Built for AWS Amplify Your Ideas · Daily life enhancement · {habits.length} commitments on
          this account
        </p>
      </section>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow="Permanent"
        title="Burn the record?"
      >
        <p className="text-sm leading-relaxed text-muted">
          This deletes every commitment, check-in, and breach on your account. It cannot be undone.
          Your login remains.
        </p>
        {clearError ? <p className="mt-3 text-xs text-rose">{clearError}</p> : null}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => setConfirmOpen(false)} className={btnGhost}>
            Cancel
          </button>
          <button
            type="button"
            onClick={clearData}
            disabled={clearing}
            className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:bg-bone disabled:opacity-50"
          >
            <Trash2 size={14} /> {clearing ? 'Deleting…' : 'Delete everything'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
