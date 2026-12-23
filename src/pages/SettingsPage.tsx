import { useEffect, useState } from 'react'
import {
  CalendarDays,
  Check,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unplug,
} from 'lucide-react'
import { Modal } from '../components/Modal'
import { Button, Card, Input } from '../components/Primitives'
import { errorMessage } from '../lib/backend'
import { ENFORCEMENT } from '../lib/enforcement'
import { preloadGoogleIdentityServices } from '../lib/googleCalendar'
import { cn } from '../lib/ui'
import { useApp } from '../state/AppData'
import type { EnforcementLevel } from '../lib/types'

function formatSyncTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function SettingsPage() {
  const {
    profile,
    user,
    habits,
    strikes,
    google,
    saveProfile,
    signOut,
    changePassword,
    clearAllData,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncAllGoogleCalendar,
  } = useApp()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [nameSaved, setNameSaved] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordSaved, setPasswordSaved] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [levelBusy, setLevelBusy] = useState<EnforcementLevel | null>(null)
  const [levelError, setLevelError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState<string | null>(null)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [disconnectBusy, setDisconnectBusy] = useState<'keep' | 'remove' | null>(null)
  const [disconnectError, setDisconnectError] = useState<string | null>(null)

  useEffect(() => {
    setName(profile?.display_name ?? '')
  }, [profile?.display_name])

  useEffect(() => {
    if (google.configured) preloadGoogleIdentityServices()
  }, [google.configured])

  const openBreaches = strikes.filter((strike) => !strike.resolved).length
  const level = profile?.enforcement_level ?? 'strict'
  const googleConnected = google.status === 'connected'
  const googleExpired = google.status === 'expired'
  const googleConnecting = google.status === 'connecting'
  const googleStatusLabel = googleConnecting
    ? 'Connecting…'
    : googleConnected
      ? 'Connected'
      : googleExpired
        ? 'Session expired'
        : 'Not connected'
  const googleStatusDetail = googleConnecting
    ? 'Waiting for Google sign-in in the popup…'
    : googleConnected
      ? 'Access stays in memory for this tab only and is never saved.'
      : googleExpired
        ? 'Reconnect to resume syncing. Access tokens are never saved.'
        : 'Connect to mirror commitments as recurring calendar events.'
  const linkedEventsLabel = `${google.linkedCount} linked ${google.linkedCount === 1 ? 'event' : 'events'}`
  const googleBusy = google.busy || googleConnecting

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

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    setPasswordError(null)
    setPasswordSaved(false)
    if (!currentPassword) {
      setPasswordError('Enter your current password.')
      return
    }
    if (!newPassword) {
      setPasswordError('Enter a new password.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.')
      return
    }
    if (newPassword.length > 128) {
      setPasswordError('Use 128 characters or fewer for your new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Those new passwords do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choose a password different from your current one.')
      return
    }
    setPasswordBusy(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSaved(true)
    } catch (caught) {
      setPasswordError(errorMessage(caught))
    } finally {
      setPasswordBusy(false)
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

  const toggleGoogleCalendar = () => {
    if (googleBusy || !google.configured) return
    if (googleConnected) {
      setDisconnectError(null)
      setDisconnectOpen(true)
      return
    }
    void connectGoogleCalendar()
  }

  const openDisconnect = () => {
    setDisconnectError(null)
    setDisconnectOpen(true)
  }

  const closeDisconnect = () => {
    if (disconnectBusy) return
    setDisconnectOpen(false)
    setDisconnectError(null)
  }

  const confirmDisconnect = async (removeEvents: boolean) => {
    setDisconnectError(null)
    setDisconnectBusy(removeEvents ? 'remove' : 'keep')
    try {
      await disconnectGoogleCalendar({ removeEvents })
      setDisconnectOpen(false)
    } catch (caught) {
      setDisconnectError(errorMessage(caught))
    } finally {
      setDisconnectBusy(null)
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <p className="page-kicker">Account and contract</p>
          <h1 className="page-title">Settings</h1>
          <p className="page-description">Update your identity, enforcement level, or account data.</p>
        </div>
      </header>

      <div className="settings-layout">
        <div className="settings-primary">
          <Card as="section" className="settings-section">
            <div className="settings-section-heading">
              <p className="section-kicker">Profile</p>
              <h2 className="section-title">Your identity</h2>
              <p className="section-description">This name appears with your record.</p>
            </div>
            <form onSubmit={saveName} className="settings-form">
              <div className="field-group">
                <label htmlFor="display-name" className="field-label">Display name</label>
                <Input
                  id="display-name"
                  className="field-control"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  autoComplete="name"
                />
              </div>
              <div className="field-group">
                <span className="field-label">Account email</span>
                <p className="settings-email">{user?.email ?? '—'}</p>
              </div>
              {nameError ? <p role="alert" className="inline-error">{nameError}</p> : null}
              <div className="form-actions form-actions-start">
                <Button variant="primary" type="submit" disabled={savingName}>
                  <Check size={16} aria-hidden="true" /> {savingName ? 'Saving…' : 'Save name'}
                </Button>
                {nameSaved ? <span className="settings-saved">Changes saved</span> : null}
              </div>
            </form>
          </Card>

          <Card as="section" className="settings-section">
            <div className="settings-section-heading">
              <p className="section-kicker">Security</p>
              <h2 className="section-title">Password</h2>
              <p className="section-description">
                Change the password you use to sign in. This signs out your other devices.
              </p>
            </div>
            <form onSubmit={savePassword} className="settings-form">
              <div className="field-group">
                <label htmlFor="current-password" className="field-label">Current password</label>
                <Input
                  id="current-password"
                  type="password"
                  className="field-control"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </div>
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
                <label htmlFor="confirm-new-password" className="field-label">
                  Confirm new password
                </label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  className="field-control"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repeat your new password"
                  autoComplete="new-password"
                />
              </div>
              {passwordError ? <p role="alert" className="inline-error">{passwordError}</p> : null}
              <div className="form-actions form-actions-start">
                <Button variant="primary" type="submit" disabled={passwordBusy}>
                  <KeyRound size={16} aria-hidden="true" />{' '}
                  {passwordBusy ? 'Updating…' : 'Change password'}
                </Button>
                {passwordSaved ? (
                  <span role="status" className="settings-saved">
                    Password changed. Other devices signed out.
                  </span>
                ) : null}
              </div>
            </form>
          </Card>

          <Card as="section" className="settings-section">
            <div className="settings-section-heading">
              <p className="section-kicker">Enforcement</p>
              <h2 className="section-title">Choose your limit</h2>
              <p className="section-description">
                The limit applies immediately. Lowering it can pause access if you already have open
                breaches.
              </p>
            </div>
            <p className="settings-breach-count">
              Current record: <strong>{openBreaches} open {openBreaches === 1 ? 'breach' : 'breaches'}</strong>
            </p>
            <div className="enforcement-options" role="group" aria-label="Enforcement level">
              {(Object.keys(ENFORCEMENT) as EnforcementLevel[]).map((entry) => {
                const config = ENFORCEMENT[entry]
                const active = entry === level
                return (
                  <Button
                    key={entry}
                    variant={active ? 'primary' : 'secondary'}
                    type="button"
                    onClick={() => changeLevel(entry)}
                    disabled={levelBusy !== null}
                    aria-pressed={active}
                    className="enforcement-option"
                  >
                    <span className="enforcement-option-heading">
                      <strong>{config.label}</strong>
                      {active ? <Check size={16} aria-label="Current level" /> : null}
                    </span>
                    <span className="enforcement-option-blurb">
                      {levelBusy === entry ? 'Applying…' : config.blurb}
                    </span>
                    <span className="enforcement-option-detail">{config.detail}</span>
                  </Button>
                )
              })}
            </div>
            {levelError ? <p role="alert" className="inline-error">{levelError}</p> : null}
          </Card>

          {google.configured ? (
            <Card as="section" className="settings-section google-calendar-section">
              <div className="settings-section-heading">
                <p className="section-kicker">Integration</p>
                <h2 className="section-title">Google Calendar</h2>
                <p className="section-description">
                  Mirror active commitments as recurring events at 9:00–9:30 AM in your local time
                  zone with a 10-minute reminder. Editing updates the event; archiving or deleting
                  removes it.
                </p>
              </div>

              <div className="google-connect-row">
                <div className="google-connect-copy">
                  <p id="google-calendar-toggle-label" className="google-connect-title">
                    Connect Google Calendar
                  </p>
                  <p className="google-connect-hint">
                    Disconnecting leaves your Google events alone unless you choose to remove them.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  className="google-toggle"
                  aria-checked={googleConnected}
                  aria-labelledby="google-calendar-toggle-label"
                  onClick={toggleGoogleCalendar}
                  disabled={googleBusy}
                >
                  <span className="google-toggle-thumb" aria-hidden="true" />
                </button>
              </div>

              <div className="google-status-line">
                <span className={cn('google-status-pill', `is-${google.status}`)}>
                  <span className="google-status-dot" aria-hidden="true" />
                  {googleStatusLabel}
                </span>
                <span>{googleStatusDetail}</span>
              </div>
              <p className="google-calendar-meta">
                {google.linkedCount === 0
                  ? 'No events linked yet.'
                  : googleConnected
                    ? `${linkedEventsLabel} ${google.linkedCount === 1 ? 'is' : 'are'} managed by Habit Enforcer.`
                    : `${linkedEventsLabel} ${google.linkedCount === 1 ? 'remains' : 'remain'} in Google Calendar.`}
              </p>

              <div className="google-calendar-actions">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => void syncAllGoogleCalendar()}
                  disabled={google.status === 'disconnected' || googleBusy}
                >
                  <RefreshCw size={15} aria-hidden="true" /> {google.busy ? 'Syncing…' : 'Sync all habits'}
                </Button>
                {googleExpired ? (
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => void connectGoogleCalendar()}
                    disabled={googleBusy}
                  >
                    <CalendarDays size={15} aria-hidden="true" /> Reconnect
                  </Button>
                ) : null}
                {googleConnected || googleExpired ? (
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={openDisconnect}
                    disabled={googleBusy}
                  >
                    <Unplug size={15} aria-hidden="true" /> Disconnect
                  </Button>
                ) : null}
              </div>

              <div className="google-sync-result" role="status" aria-live="polite">
                <span className="field-label">Last sync result</span>
                {google.lastSync ? (
                  <p
                    className={cn(
                      'google-sync-result-text',
                      google.lastSync.ok ? 'is-ok' : 'is-error',
                    )}
                  >
                    <span className="google-sync-result-time">
                      {formatSyncTime(google.lastSync.at)}
                    </span>{' '}
                    — {google.lastSync.message}
                  </p>
                ) : (
                  <p className="google-sync-result-text">No sync yet in this session.</p>
                )}
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="settings-secondary">
          <Card as="section" className="settings-section">
            <div className="settings-section-heading">
              <p className="section-kicker">Access</p>
              <h2 className="section-title">Account</h2>
              <p className="section-description">
                Signing out is always allowed. Signing in again returns you to your current record.
              </p>
            </div>
            <Button variant="secondary" type="button" onClick={signOut}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </Button>
            <div className="settings-danger">
              <div className="settings-danger-heading">
                <ShieldAlert size={17} aria-hidden="true" />
                <h3>Delete account data</h3>
              </div>
              <p>This removes every commitment, check-in, and breach. Your login remains.</p>
              <Button variant="danger" type="button" onClick={() => setConfirmOpen(true)}>
                <Trash2 size={15} aria-hidden="true" /> Delete all data
              </Button>
            </div>
          </Card>

          <Card as="section" className="settings-facts">
            <p className="section-kicker">About your record</p>
            <p>
              Integrity is calculated from check-ins, skips, and breaches. It is not stored as a
              separate value.
            </p>
            <p className="settings-facts-footer">
              {habits.length} commitments · private to your account
            </p>
          </Card>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow="Permanent action"
        title="Delete all account data?"
      >
        <p className="dialog-copy">
          This deletes every commitment, check-in, and breach on your account. It cannot be undone.
          Your login remains.
        </p>
        {clearError ? <p role="alert" className="inline-error">{clearError}</p> : null}
        <div className="form-actions">
          <Button variant="ghost" type="button" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" type="button" onClick={clearData} disabled={clearing}>
            <Trash2 size={15} aria-hidden="true" /> {clearing ? 'Deleting…' : 'Delete permanently'}
          </Button>
        </div>
      </Modal>

      <Modal
        open={disconnectOpen}
        onClose={closeDisconnect}
        eyebrow="Google Calendar"
        title="Disconnect Google Calendar?"
      >
        <p className="dialog-copy">
          Disconnecting revokes this tab&apos;s Google access and clears the token from memory.
          Existing events stay in your Google Calendar unless you choose to remove all events
          (which also disconnects).
        </p>
        <p className="google-disconnect-count">
          {google.linkedCount === 0
            ? 'No linked events are recorded for this account.'
            : `${linkedEventsLabel} can be removed from Google Calendar.`}
        </p>
        {disconnectError ? (
          <p role="alert" className="inline-error">
            {disconnectError}
          </p>
        ) : null}
        <div className="form-actions google-disconnect-actions">
          <Button
            variant="ghost"
            type="button"
            onClick={closeDisconnect}
            disabled={disconnectBusy !== null}
          >
            Cancel
          </Button>
          <Button
            variant="secondary"
            type="button"
            onClick={() => void confirmDisconnect(false)}
            disabled={disconnectBusy !== null}
          >
            <Unplug size={15} aria-hidden="true" />{' '}
            {disconnectBusy === 'keep' ? 'Disconnecting…' : 'Disconnect only'}
          </Button>
          <Button
            variant="danger"
            type="button"
            onClick={() => void confirmDisconnect(true)}
            disabled={disconnectBusy !== null}
          >
            <Trash2 size={15} aria-hidden="true" />{' '}
            {disconnectBusy === 'remove' ? 'Removing events…' : 'Remove all events'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
