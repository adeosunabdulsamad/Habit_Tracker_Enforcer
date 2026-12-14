import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Flame, Plus, ShieldAlert, Target } from 'lucide-react'
import { HabitCard } from '../components/HabitCard'
import { HabitForm } from '../components/HabitForm'
import { Heatmap } from '../components/Heatmap'
import { Modal } from '../components/Modal'
import { ALL_DAYS, WEEKDAYS_ONLY, formatLong, formatShort, todayKey } from '../lib/dates'
import { computeIntegrity, habitStats, isScheduled, lockdownState } from '../lib/enforcement'
import { errorMessage } from '../lib/backend'
import { cn, btnGhost, btnPrimary, cardClass, inputClass, labelClass } from '../lib/ui'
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
    checkins.filter((checkin) => checkin.checkin_date === today).map((checkin) => [checkin.habit_id, checkin]),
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
  const rate = scheduled30 === 0 ? 0 : Math.round((done30 / scheduled30) * 100)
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
    <div className="space-y-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            {formatLong(today)}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.8rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-bone">
            Today's <span className="italic text-lime">contract.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            {totalToday === 0
              ? 'Nothing is scheduled today. Rest is part of the contract — but the ledger remembers.'
              : `${doneToday} of ${totalToday} fulfilled. ${totalToday - doneToday} still owed before midnight.`}
          </p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className={btnPrimary}>
          <Plus size={15} /> New commitment
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className={cn(cardClass, 'p-5')}>
          <div className="flex items-center justify-between">
            <p className={labelClass}>Integrity</p>
            <Target size={14} className="text-lime" />
          </div>
          <p className="mt-2 font-display text-5xl leading-none text-bone">{integrity}</p>
          <p className="mt-2 text-[11px] text-muted">Check-ins earned minus skips and forfeits.</p>
        </div>
        <div className={cn(cardClass, 'p-5')}>
          <div className="flex items-center justify-between">
            <p className={labelClass}>Best active streak</p>
            <Flame size={14} className="text-amber" />
          </div>
          <p className="mt-2 font-display text-5xl leading-none text-bone">
            {bestStreak}
            <span className="ml-1 font-sans text-sm text-muted">days</span>
          </p>
          <p className="mt-2 text-[11px] text-muted">Consecutive scheduled days kept.</p>
        </div>
        <div className={cn(cardClass, 'p-5')}>
          <div className="flex items-center justify-between">
            <p className={labelClass}>30-day keep rate</p>
            <ShieldAlert size={14} className={rate >= 80 ? 'text-lime' : 'text-amber'} />
          </div>
          <p className="mt-2 font-display text-5xl leading-none text-bone">
            {rate}
            <span className="ml-1 font-sans text-sm text-muted">%</span>
          </p>
          <p className="mt-2 text-[11px] text-muted">
            {done30} of {scheduled30} scheduled days kept.
          </p>
        </div>
      </section>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-8">
          <section>
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-3xl leading-none text-bone">Due today</h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                {doneToday}/{totalToday} · {percent}%
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-lime transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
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

            {activeHabits.length === 0 ? (
              <div className={cn(cardClass, 'mt-5 p-6 sm:p-8')}>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lime">
                  Empty contract
                </p>
                <h3 className="mt-2 font-display text-4xl leading-none text-bone">
                  Start with one promise.
                </h3>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
                  Pick a starter commitment or write your own. The Enforcer will handle the rest —
                  including the uncomfortable part.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {QUICK_START.map((entry) => (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => quickAdd(entry)}
                      disabled={quickBusy !== null}
                      className={cn(
                        'flex items-center gap-2 rounded-full border border-line px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-bone transition hover:border-lime/60 hover:bg-lime/5 disabled:opacity-50',
                      )}
                    >
                      <span className="text-base">{entry.emoji}</span>
                      {quickBusy === entry.name ? 'Adding…' : entry.name}
                    </button>
                  ))}
                  <button type="button" onClick={() => setFormOpen(true)} className={btnGhost}>
                    Custom →
                  </button>
                </div>
                {quickError ? <p className="mt-3 text-xs text-rose">{quickError}</p> : null}
              </div>
            ) : null}

            {activeHabits.length > 0 && todayHabits.length === 0 ? (
              <div className={cn(cardClass, 'mt-5 p-6')}>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-lime">Rest day</p>
                <h3 className="mt-2 font-display text-3xl leading-none text-bone">
                  Nothing due today.
                </h3>
                <p className="mt-2 text-sm text-muted">
                  No commitments are scheduled. Enjoy it — the Enforcer is off duty until tomorrow.
                </p>
              </div>
            ) : null}
          </section>

        </div>

        <aside className="space-y-5">
          <section className={cn(cardClass, 'p-5')}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl leading-none text-bone">The record</h2>
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                12 weeks
              </span>
            </div>
            <div className="mt-4">
              <Heatmap habits={habits} checkins={checkins} strikes={strikes} />
            </div>
          </section>

          <section className={cn(cardClass, 'p-5')}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl leading-none text-bone">Breach ledger</h2>
              <span
                className={cn(
                  'font-mono text-[9px] uppercase tracking-[0.14em]',
                  unresolved.length > 0 ? 'text-rose' : 'text-lime',
                )}
              >
                {unresolved.length > 0 ? `${unresolved.length} open` : 'clean'}
              </span>
            </div>
            {recentStrikes.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                No breaches. A clean record is a fragile thing.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {recentStrikes.map((strike) => {
                  const habit = habits.find((entry) => entry.id === strike.habit_id)
                  return (
                    <li key={strike.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="text-base">{habit?.emoji ?? '◆'}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs text-bone">
                            {habit?.name ?? 'Commitment'}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                            {formatShort(strike.missed_date)} · −{strike.stake}
                          </span>
                        </span>
                      </span>
                      <span
                        className={cn(
                          'shrink-0 font-mono text-[9px] uppercase tracking-[0.1em]',
                          strike.resolved ? 'text-muted' : 'text-rose',
                        )}
                      >
                        {strike.resolved ? 'closed' : 'open'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            <Link
              to="/ledger"
              className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-lime hover:text-bone"
            >
              Open the ledger <ArrowUpRight size={12} />
            </Link>
          </section>

          <section className={cn(cardClass, 'p-5')}>
            <p className={labelClass}>Enforcement</p>
            <p className="mt-2 font-display text-3xl leading-none capitalize text-bone">{level}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {lockdown.tolerance === 1
                ? 'One unresolved breach is forgiven. The second locks the desk.'
                : lockdown.tolerance === 0
                  ? 'The first unresolved breach locks the desk. No passes.'
                  : 'Two unresolved breaches are forgiven. The third locks the desk.'}
            </p>
            <Link
              to="/settings"
              className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted hover:text-bone"
            >
              Change the terms <ArrowUpRight size={12} />
            </Link>
          </section>
        </aside>
      </div>

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} onSubmit={addHabit} />

      <Modal
        open={skipTarget !== null}
        onClose={() => setSkipTarget(null)}
        eyebrow="Planned skip"
        title="Name the reason."
      >
        <form onSubmit={submitSkip} className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            Skipping <span className="text-bone">{skipTarget?.name}</span> breaks the streak and costs
            half the stake. It is not a breach — but it stays on the record.
          </p>
          <div>
            <label htmlFor="skip-note" className={labelClass}>
              Reason
            </label>
            <textarea
              id="skip-note"
              className={cn(inputClass, 'mt-2 resize-none')}
              rows={3}
              maxLength={500}
              value={skipNote}
              onChange={(event) => setSkipNote(event.target.value)}
              placeholder="Travel day, injury, a deliberate rest…"
              autoFocus
            />
          </div>
          {skipError ? (
            <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">
              {skipError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={() => setSkipTarget(null)} className={btnGhost}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary} disabled={skipBusy}>
              {skipBusy ? 'Recording…' : 'Skip with reason'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
