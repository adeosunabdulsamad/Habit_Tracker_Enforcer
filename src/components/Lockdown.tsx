import { useState } from 'react'
import { ArrowRight, LogOut, ShieldAlert } from 'lucide-react'
import { lockdownState } from '../lib/enforcement'
import { formatShort } from '../lib/dates'
import { cn, btnGhost, btnPrimary, cardClass } from '../lib/ui'
import { useApp } from '../state/AppData'
import { Logo } from './Logo'
import { PenanceForm } from './PenanceForm'

export function Lockdown() {
  const { profile, strikes, habits, servePenance, logLate, signOut } = useApp()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const level = profile?.enforcement_level ?? 'strict'
  const state = lockdownState(level, strikes)
  const selected =
    state.unresolved.find((strike) => strike.id === selectedId) ?? state.unresolved[0]
  const habit = selected ? habits.find((entry) => entry.id === selected.habit_id) : undefined

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-0 size-[40rem] rounded-full bg-rose/[0.09] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 bottom-0 size-[32rem] rounded-full bg-amber/[0.05] blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8 lg:px-10">
        <header className="flex items-center justify-between gap-4">
          <Logo to="/" />
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-2 rounded-full border border-rose/30 bg-rose/10 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-rose sm:inline-flex">
              <ShieldAlert size={12} /> Enforcer protocol active
            </span>
            <button type="button" onClick={signOut} className={btnGhost}>
              <LogOut size={13} /> Sign out
            </button>
          </div>
        </header>

        <div className="mt-12 grid flex-1 gap-10 lg:mt-16 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-16">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-rose">
              {state.excess} unresolved {state.excess === 1 ? 'breach' : 'breaches'} past your limit
            </p>
            <h1 className="mt-4 font-display text-[clamp(3.4rem,8vw,6.8rem)] leading-[0.88] tracking-tight text-bone">
              You owe
              <br />
              <span className="italic text-rose">the work.</span>
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
              Your {profile?.enforcement_level ?? 'strict'} contract allows{' '}
              {state.tolerance} unresolved {state.tolerance === 1 ? 'breach' : 'breaches'}. You have{' '}
              {state.unresolved.length}. The dashboard, habits, and settings are sealed until one
              breach is closed.
            </p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-bone/70">
              The Enforcer does not negotiate. Serve one penance below, or log the work you actually
              did.
            </p>

            <div className="mt-9">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Your open breaches
              </p>
              <div className="space-y-2">
                {state.unresolved.map((strike) => {
                  const entry = habits.find((candidate) => candidate.id === strike.habit_id)
                  const active = selected?.id === strike.id
                  return (
                    <button
                      key={strike.id}
                      type="button"
                      onClick={() => setSelectedId(strike.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left transition',
                        active
                          ? 'border-rose/50 bg-rose/[0.07]'
                          : 'border-line bg-coal/50 hover:border-bone/30',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="text-xl">{entry?.emoji ?? '◆'}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-bone">
                            {entry?.name ?? 'Missed commitment'}
                          </span>
                          <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                            {formatShort(strike.missed_date)} · {strike.stake} integrity
                          </span>
                        </span>
                      </span>
                      <ArrowRight
                        size={15}
                        className={active ? 'text-rose' : 'text-muted'}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className={cn(cardClass, 'border-rose/20 p-5 sm:p-7')}>
            <div className="mb-5 flex items-center gap-3 border-b border-line pb-4">
              <span className="grid size-9 place-items-center rounded-full bg-rose/10 text-rose">
                <ShieldAlert size={16} />
              </span>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-rose">
                  Clearance required
                </p>
                <p className="font-display text-2xl leading-none text-bone">Serve one penance.</p>
              </div>
            </div>
            {selected ? (
              <PenanceForm
                strike={selected}
                habit={habit}
                onSubmit={(penance, note) => servePenance(selected, penance, note)}
                onLogLate={() => logLate(selected)}
                compact
              />
            ) : (
              <p className="text-sm text-muted">No open breaches. Reloading your record…</p>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <button type="button" onClick={signOut} className={cn(btnPrimary, 'w-full')}>
                <LogOut size={14} /> Leave the contract
              </button>
              <p className="mt-2 text-center text-[10px] leading-relaxed text-muted">
                Signing out is the only exit. Signing back in returns you here.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
