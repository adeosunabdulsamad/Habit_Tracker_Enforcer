import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  CalendarX2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ChevronRight,
  RefreshCw,
  Scale,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react'
import { computeIntegrity, habitStats, lockdownState } from '../lib/enforcement'
import { todayKey } from '../lib/dates'
import { cn } from '../lib/ui'
import { useApp } from '../state/AppData'
import { Lockdown } from './Lockdown'
import { Logo } from './Logo'
import { Badge, Button } from './Primitives'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/habits', label: 'Commitments', icon: ListChecks, end: false },
  { to: '/ledger', label: 'Record', icon: Scale, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

export function AppShell({ children }: { children: ReactNode }) {
  const {
    profile,
    habits,
    checkins,
    strikes,
    signOut,
    google,
    retryGoogleCalendar,
    dismissGoogleError,
  } = useApp()
  const today = todayKey()
  const integrity = computeIntegrity(habits, checkins, strikes)
  const bestStreak = habits
    .filter((habit) => !habit.archived_at)
    .reduce((best, habit) => Math.max(best, habitStats(habit, checkins, today).currentStreak), 0)
  const unresolved = strikes.filter((strike) => !strike.resolved).length
  const lockdown = lockdownState(profile?.enforcement_level ?? 'strict', strikes)
  const googleErrorTitle =
    google.error?.kind === 'expired'
      ? 'Google Calendar session expired'
      : google.error?.kind === 'not_connected'
        ? 'Google Calendar is not connected'
        : google.error?.kind === 'revoke'
          ? 'Google Calendar disconnected'
          : google.error?.kind === 'auth'
            ? 'Google Calendar connection failed'
            : 'Google Calendar sync failed'
  const googleRetryLabel =
    google.error?.kind === 'expired'
      ? 'Reconnect & retry'
      : google.error?.kind === 'not_connected'
        ? 'Connect & retry'
        : 'Retry'

  if (lockdown.locked) return <Lockdown />

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <Logo to="/" />
          <nav className="app-nav" aria-label="Primary navigation">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn('app-nav-link', isActive && 'is-active')}
              >
                <item.icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="app-account">
            <div className="app-score">
              <span className="app-score-label">Integrity</span>
              <span className="app-score-value">{integrity}</span>
            </div>
            <span className="app-user-name">{profile?.display_name ?? 'Account'}</span>
            <Button
              variant="ghost"
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="ui-button--icon app-sign-out"
            >
              <LogOut size={17} />
            </Button>
          </div>
        </div>
      </header>

      <main className="app-content">
        {google.configured && google.error ? (
          <div className="google-sync-banner" role="alert">
            <div className="google-sync-banner-copy">
              <CalendarX2 size={18} aria-hidden="true" />
              <div>
                <strong>{googleErrorTitle}</strong>
                <p>{google.error.message}</p>
              </div>
            </div>
            <div className="google-sync-banner-actions">
              {google.error.retryable ? (
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => void retryGoogleCalendar()}
                  disabled={google.busy || google.status === 'connecting'}
                >
                  <RefreshCw size={14} aria-hidden="true" /> {googleRetryLabel}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                type="button"
                onClick={dismissGoogleError}
                aria-label="Dismiss Google Calendar error"
                className="google-sync-banner-dismiss"
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
        {unresolved > 0 ? (
          <NavLink to="/ledger" className="app-notice">
            <span className="app-notice-copy">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                <strong>{unresolved} unresolved {unresolved === 1 ? 'breach' : 'breaches'}</strong>
                <span className="app-notice-detail">Your record needs attention.</span>
              </span>
            </span>
            <span className="app-notice-action">Review record <ChevronRight size={16} aria-hidden="true" /></span>
          </NavLink>
        ) : null}
        {children}
      </main>

      <nav className="app-mobile-nav" aria-label="Primary navigation">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => cn('app-mobile-nav-link', isActive && 'is-active')}
          >
            <item.icon size={19} aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <div className="app-mobile-integrity" aria-label={`Integrity ${integrity}`}>
          <Badge variant={unresolved > 0 ? 'danger' : 'positive'}>
            {unresolved > 0 ? <ShieldAlert size={14} /> : null}
            {unresolved > 0 ? `${unresolved} open` : `${bestStreak} day streak`}
          </Badge>
        </div>
      </nav>
    </div>
  )
}
