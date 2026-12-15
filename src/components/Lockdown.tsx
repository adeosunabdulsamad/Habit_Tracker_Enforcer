import { useState } from 'react'
import { ArrowRight, LogOut, ShieldAlert } from 'lucide-react'
import { lockdownState } from '../lib/enforcement'
import { formatShort } from '../lib/dates'
import { useApp } from '../state/AppData'
import { Logo } from './Logo'
import { PenanceForm } from './PenanceForm'
import { Badge, Button, Card } from './Primitives'
import { HabitMark } from './Marks'

export function Lockdown() {
  const { profile, strikes, habits, servePenance, logLate, signOut } = useApp()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const level = profile?.enforcement_level ?? 'strict'
  const state = lockdownState(level, strikes)
  const selected =
    state.unresolved.find((strike) => strike.id === selectedId) ?? state.unresolved[0]
  const habit = selected ? habits.find((entry) => entry.id === selected.habit_id) : undefined

  return (
    <div className="lockdown-page">
      <header className="lockdown-header">
        <Logo to="/" />
        <Button variant="ghost" type="button" onClick={signOut}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </Button>
      </header>

      <main className="lockdown-layout">
        <section className="lockdown-explanation" aria-labelledby="lockdown-title">
          <Badge variant="danger">
            <ShieldAlert size={15} aria-hidden="true" /> Access paused · {state.excess} over limit
          </Badge>
          <h1 id="lockdown-title">Resolve a breach to continue.</h1>
          <p className="lockdown-description">
            Your <strong>{level}</strong> contract allows {state.tolerance} unresolved{' '}
            {state.tolerance === 1 ? 'breach' : 'breaches'}. There are {state.unresolved.length} open.
            Close one breach to restore access to your commitments.
          </p>
          <p className="lockdown-instruction">
            Select a breach, then record a penance or log the work if you completed it.
          </p>

          <div className="lockdown-breach-section">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Requires action</p>
                <h2 className="section-title">Open breaches <span>{state.unresolved.length}</span></h2>
              </div>
            </div>
            <div className="lockdown-breach-list">
              {state.unresolved.map((strike) => {
                const entry = habits.find((candidate) => candidate.id === strike.habit_id)
                const active = selected?.id === strike.id
                return (
                  <Button
                    key={strike.id}
                    variant="secondary"
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(strike.id)}
                    className={active ? 'lockdown-breach lockdown-breach-selected' : 'lockdown-breach'}
                  >
                    <HabitMark value={entry?.emoji ?? ''} className="lockdown-breach-mark" />
                    <span className="lockdown-breach-copy">
                      <strong>{entry?.name ?? 'Missed commitment'}</strong>
                      <span>{formatShort(strike.missed_date)} · {strike.stake} points forfeited</span>
                    </span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                )
              })}
            </div>
          </div>
        </section>

        <Card className="lockdown-panel">
          <div className="lockdown-panel-heading">
            <div className="lockdown-panel-icon"><ShieldAlert size={19} aria-hidden="true" /></div>
            <div>
              <p className="section-kicker">Clearance</p>
              <h2>Resolve this breach</h2>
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
            <p className="dialog-copy">No open breaches remain. Your record is refreshing.</p>
          )}
          <div className="lockdown-exit">
            <p>Signing out does not clear a breach. You will return to this screen when you sign in again.</p>
            <Button variant="ghost" type="button" onClick={signOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </Button>
          </div>
        </Card>
      </main>
    </div>
  )
}
