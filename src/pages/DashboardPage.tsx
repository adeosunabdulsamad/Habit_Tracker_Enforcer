import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Flame, Plus, ShieldAlert, Target } from 'lucide-react'
import { HabitCard } from '../components/HabitCard'
import { HabitForm } from '../components/HabitForm'
import { Heatmap } from '../components/Heatmap'
import { IntegrityChart } from '../components/IntegrityChart'
import { Modal } from '../components/Modal'
import { Button, Card, EmptyState, TextArea, Badge } from '../components/Primitives'
import { HabitMark } from '../components/Marks'
import { ALL_DAYS, WEEKDAYS_ONLY, formatLong, formatShort, todayKey } from '../lib/dates'
import { computeIntegrity, habitStats, isScheduled, lockdownState } from '../lib/enforcement'
import { errorMessage } from '../lib/backend'
import { useApp } from '../state/AppData'
import type { Habit, NewHabit } from '../lib/types'

const QUICK_START: NewHabit[] = [
  { name: 'Deep work block', emoji: '🧠', color: 'lime', days: WEEKDAYS_ONLY, stake: 20 },
  { name: 'Morning run', emoji: '🏃', color: 'amber', days: ALL_DAYS, stake: 10 },
  { name: 'Read 20 pages', emoji: '📚', color: 'sky', days: ALL_DAYS, stake: 5 },
]

export function DashboardPage() {
  const {
    profile,
    habits,
    checkins,
    strikes,
    markDone,
    skipHabit,
    undoCheckin,
    addHabit,
  } = useApp()
  const today = todayKey()
  const [formOpen, setFormOpen] = useState(false)
  const [skipTarget, setSkipTarget] = useState<Habit | null>(null)
  const [skipNote, setSkipNote] = useState('')
  const [skipError, setSkipError] = useState<string | null>(null)
  const [skipBusy, setSkipBusy] = useState(false)
  const [quickBusy, setQuickBusy] = useState<string | null>(null)
  const [quickError, setQuickError] = useState<string | null>(null)

  const activeHabits = habits.filter((habit) => !habit.archived_at)
  const todayHabits = activeHabits.filter((habit) => isScheduled(habit, today))
  const checkinByHabit = new Map(
    checkins
      .filter((checkin) => checkin.checkin_date === today)
      .map((checkin) => [checkin.habit_id, checkin]),
  )
  const doneToday = todayHabits.filter((habit) => checkinByHabit.get(habit.id)?.status === 'done').length
  const totalToday = todayHabits.length
  const percent = totalToday === 0 ? 0 : Math.round((doneToday / totalToday) * 100)

  const integrity = computeIntegrity(habits, checkins, strikes)
  const stats = useMemo(
    () => activeHabits.map((habit) => habitStats(habit, checkins, today)),
    [activeHabits, checkins, today],
  )
  const bestStreak = stats.reduce((best, entry) => Math.max(best, entry.currentStreak), 0)
  const scheduled30 = stats.reduce((sum, entry) => sum + entry.scheduledLast30, 0)
  const done30 = stats.reduce((sum, entry) => sum + entry.doneLast30, 0)
  const rate = scheduled30 === 0 ? null : Math.round((done30 / scheduled30) * 100)
  const unresolved = strikes.filter((strike) => !strike.resolved)
  const level = profile?.enforcement_level ?? 'strict'
  const lockdown = lockdownState(level, strikes)
  const recentStrikes = strikes.slice(0, 4)

  const openSkip = (habit: Habit) => {
    setSkipTarget(habit)
    setSkipNote('')
    setSkipError(null)
  }

  const submitSkip = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!skipTarget) return
    setSkipError(null)
    setSkipBusy(true)
    try {
      await skipHabit(skipTarget.id, today, skipNote)
      setSkipTarget(null)
    } catch (caught) {
      setSkipError(errorMessage(caught))
    } finally {
      setSkipBusy(false)
    }
  }

  const quickAdd = async (input: NewHabit) => {
    setQuickError(null)
    setQuickBusy(input.name)
    try {
      await addHabit(input)
    } catch (caught) {
      setQuickError(errorMessage(caught))
    } finally {
      setQuickBusy(null)
    }
  }

  return (
    <div className="page dashboard-page">
      <header className="page-header">
        <div>
          <p className="page-kicker">{formatLong(today)}</p>
          <h1 className="page-title">Today’s plan</h1>
          <p className="page-description">
            {totalToday === 0
              ? 'No commitments are scheduled today.'
              : `${doneToday} of ${totalToday} commitments complete. Keep the rest in view.`}
          </p>
        </div>
        <Button variant="primary" type="button" onClick={() => setFormOpen(true)}>
          <Plus size={17} aria-hidden="true" /> New commitment
        </Button>
      </header>

      <section className="dashboard-summary" aria-label="Integrity and recent performance">
        <Card className="integrity-panel">
          <IntegrityChart
            score={integrity}
            habits={habits}
            checkins={checkins}
            strikes={strikes}
          />
        </Card>
        <div className="dashboard-stat-stack">
          <Card className="dashboard-stat">
            <div className="dashboard-stat-heading">
              <span className="stat-icon"><Flame size={17} aria-hidden="true" /></span>
              <p className="metric-label">Best active streak</p>
            </div>
            <p className="dashboard-stat-value">{bestStreak}<span>days</span></p>
            <p className="dashboard-stat-note">Consecutive scheduled days kept</p>
          </Card>
          <Card className="dashboard-stat">
            <div className="dashboard-stat-heading">
              <span className="stat-icon"><Target size={17} aria-hidden="true" /></span>
              <p className="metric-label">30-day keep rate</p>
            </div>
            <p className="dashboard-stat-value">{rate === null ? '—' : `${rate}%`}</p>
            <p className="dashboard-stat-note">
              {scheduled30 === 0 ? 'No scheduled days in this period' : `${done30} of ${scheduled30} days kept`}
            </p>
          </Card>
        </div>
      </section>

      <div className="dashboard-layout">
        <section className="dashboard-due" aria-labelledby="due-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Your commitments</p>
              <h2 id="due-title" className="section-title">Due today</h2>
            </div>
            <Badge variant={doneToday === totalToday && totalToday > 0 ? 'positive' : 'neutral'}>
              {doneToday} / {totalToday} complete
            </Badge>
          </div>

          {totalToday > 0 ? (
            <div
              className="day-progress"
              role="progressbar"
              aria-label="Today's commitments completed"
              aria-valuemin={0}
              aria-valuemax={totalToday}
              aria-valuenow={doneToday}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
          ) : null}

          {todayHabits.length > 0 ? (
            <div className="habit-card-list">
              {todayHabits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  checkin={checkinByHabit.get(habit.id)}
                  streak={habitStats(habit, checkins, today).currentStreak}
                  onDone={() => markDone(habit.id, today)}
                  onSkip={() => openSkip(habit)}
                  onUndo={() => undoCheckin(habit.id, today)}
                />
              ))}
            </div>
          ) : activeHabits.length === 0 ? (
            <Card className="empty-panel">
              <EmptyState
                icon={Target}
                title="Start with one commitment"
                description="Choose a simple habit you can keep. Set its schedule and stake, then make it part of your record."
              >
                <div className="quick-starts">
                  {QUICK_START.map((entry) => (
                    <Button
                      key={entry.name}
                      variant="secondary"
                      type="button"
                      onClick={() => quickAdd(entry)}
                      disabled={quickBusy !== null}
                    >
                      <HabitMark value={entry.emoji} className="quick-start-icon" />
                      {quickBusy === entry.name ? 'Adding…' : entry.name}
                    </Button>
                  ))}
                  <Button variant="ghost" type="button" onClick={() => setFormOpen(true)}>
                    Create a custom commitment
                  </Button>
                </div>
                {quickError ? <p role="alert" className="inline-error">{quickError}</p> : null}
              </EmptyState>
            </Card>
          ) : (
            <Card className="empty-panel">
              <EmptyState
                icon={Target}
                title="Nothing due today"
                description="Your schedule is clear. Use the time to prepare for the next commitment."
              />
            </Card>
          )}
        </section>

        <aside className="dashboard-aside">
          <Card as="section" className="dashboard-surface">
            <div className="section-heading section-heading-compact">
              <div>
                <p className="section-kicker">Consistency</p>
                <h2 className="section-title">The record</h2>
              </div>
              <span className="section-meta">12 weeks</span>
            </div>
            <Heatmap habits={habits} checkins={checkins} strikes={strikes} />
          </Card>

          <Card as="section" className="dashboard-surface">
            <div className="section-heading section-heading-compact">
              <div>
                <p className="section-kicker">Recent history</p>
                <h2 className="section-title">Breaches</h2>
              </div>
              <Badge variant={unresolved.length > 0 ? 'danger' : 'positive'}>
                {unresolved.length > 0 ? `${unresolved.length} open` : 'Clear'}
              </Badge>
            </div>
            {recentStrikes.length === 0 ? (
              <EmptyState
                icon={ShieldAlert}
                title="No breaches recorded"
                description="Your record is clear."
                className="dashboard-empty-compact"
              />
            ) : (
              <ul className="recent-breach-list">
                {recentStrikes.map((strike) => {
                  const habit = habits.find((entry) => entry.id === strike.habit_id)
                  return (
                    <li key={strike.id} className="recent-breach-row">
                      <HabitMark value={habit?.emoji ?? ''} className="recent-breach-icon" />
                      <span className="recent-breach-copy">
                        <strong>{habit?.name ?? 'Commitment'}</strong>
                        <span>{formatShort(strike.missed_date)} · −{strike.stake} points</span>
                      </span>
                      <span className={strike.resolved ? 'record-state' : 'record-state record-state-open'}>
                        {strike.resolved ? 'Closed' : 'Open'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link to="/ledger" className="text-link">
              View full record <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </Card>

          <Card as="section" className="enforcement-note">
            <div className="enforcement-note-icon"><ShieldAlert size={18} aria-hidden="true" /></div>
            <div>
              <p className="section-kicker">Your contract</p>
              <h2 className="enforcement-level">{level}</h2>
              <p className="enforcement-copy">
                {lockdown.tolerance === 1
                  ? 'One unresolved breach is allowed. A second pauses access.'
                  : lockdown.tolerance === 0
                    ? 'A single unresolved breach pauses access.'
                    : 'Two unresolved breaches are allowed. A third pauses access.'}
              </p>
              <Link to="/settings" className="text-link">
                Review enforcement <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} onSubmit={addHabit} />

      <Modal
        open={skipTarget !== null}
        onClose={() => setSkipTarget(null)}
        eyebrow="Planned skip"
        title="Record the reason"
      >
        <form onSubmit={submitSkip} className="form-stack">
          <p className="dialog-copy">
            Skipping <strong>{skipTarget?.name}</strong> breaks the streak and costs half the stake.
            It is not a breach, but it stays on the record.
          </p>
          <div>
            <label htmlFor="skip-note" className="field-label">Reason</label>
            <TextArea
              id="skip-note"
              className="field-control"
              rows={3}
              maxLength={500}
              value={skipNote}
              onChange={(event) => setSkipNote(event.target.value)}
              placeholder="Travel day, injury, or deliberate rest"
              autoFocus
            />
          </div>
          {skipError ? <p role="alert" className="inline-error">{skipError}</p> : null}
          <div className="form-actions">
            <Button variant="ghost" type="button" onClick={() => setSkipTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={skipBusy}>
              {skipBusy ? 'Recording…' : 'Confirm planned skip'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
