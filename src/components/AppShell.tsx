import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Flame,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Scale,
  Settings,
  ShieldAlert,
} from 'lucide-react'
import { computeIntegrity, habitStats, lockdownState } from '../lib/enforcement'
import { todayKey } from '../lib/dates'
import { cn } from '../lib/ui'
import { useApp } from '../state/AppData'
import { Lockdown } from './Lockdown'
import { Logo } from './Logo'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/habits', label: 'Commitments', icon: ListChecks, end: false },
  { to: '/ledger', label: 'Ledger', icon: Scale, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, habits, checkins, strikes, signOut } = useApp()
  const today = todayKey()
  const integrity = computeIntegrity(habits, checkins, strikes)
  const bestStreak = habits
    .filter((habit) => !habit.archived_at)
    .reduce((best, habit) => Math.max(best, habitStats(habit, checkins, today).currentStreak), 0)
  const unresolved = strikes.filter((strike) => !strike.resolved).length
  const lockdown = lockdownState(profile?.enforcement_level ?? 'strict', strikes)

  if (lockdown.locked) return <Lockdown />

  return (
    <div className="min-h-screen bg-ink">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-ink px-5 py-6 lg:flex">
        <Logo to="/" />

        <nav className="mt-10 space-y-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition',
                  isActive
                    ? 'bg-bone text-ink'
                    : 'text-muted hover:bg-slate hover:text-bone',
                )
              }
            >
              <item.icon size={15} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-4">
          <div className="rounded-2xl border border-line bg-coal p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">Integrity</p>
            <p className="mt-1 font-display text-4xl leading-none text-bone">{integrity}</p>
            <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <span className="flex items-center gap-1.5">
                <Flame size={11} className="text-amber" /> {bestStreak} best
              </span>
              {unresolved > 0 ? (
                <span className="flex items-center gap-1.5 text-rose">
                  <ShieldAlert size={11} /> {unresolved} open
                </span>
              ) : (
                <span className="text-lime">clean record</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-bone">{profile?.display_name ?? 'Operator'}</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                {profile?.enforcement_level ?? 'strict'} contract
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-bone/40 hover:text-bone"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-ink/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo to="/" />
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            {integrity} integrity
          </span>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            className="grid size-8 place-items-center rounded-full border border-line text-muted"
          >
            <LogOut size={13} />
          </button>
        </div>
      </header>

      <div className="lg:pl-60">
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14 lg:pl-8 lg:pt-10">
          {unresolved > 0 && !lockdown.locked ? (
            <NavLink
              to="/ledger"
              className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-amber/25 bg-amber/[0.06] px-4 py-3 transition hover:border-amber/50"
            >
              <span className="flex items-center gap-2 text-sm text-amber">
                <ShieldAlert size={15} />
                {unresolved} unresolved {unresolved === 1 ? 'breach' : 'breaches'} on record. The
                Enforcer is watching.
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber/80">
                Open ledger →
              </span>
            </NavLink>
          ) : null}
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1.5 py-3 font-mono text-[9px] uppercase tracking-[0.1em] transition',
                  isActive ? 'text-lime' : 'text-muted',
                )
              }
            >
              <item.icon size={17} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
