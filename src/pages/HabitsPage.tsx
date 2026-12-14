import { useState } from 'react'
import { Archive, Flame, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { HabitForm } from '../components/HabitForm'
import { Modal } from '../components/Modal'
import { errorMessage } from '../lib/backend'
import { scheduleLabel, todayKey } from '../lib/dates'
import { habitStats } from '../lib/enforcement'
import { HABIT_COLORS } from '../lib/colors'
import { cn, btnGhost, btnPrimary, cardClass, labelClass } from '../lib/ui'
import { useApp } from '../state/AppData'
import type { Habit, NewHabit } from '../lib/types'

function HabitRow({
  habit,
  streak,
  busy,
  onEdit,
  onArchive,
  onDelete,
  archived,
}: {
  habit: Habit
  streak: number
  busy: boolean
  onEdit: () => void
  onArchive: () => void
  onDelete: () => void
  archived: boolean
}) {
  const colors = HABIT_COLORS[habit.color]
  return (
    <article
      className={cn(
        cardClass,
        'flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
        archived && 'opacity-60',
      )}
    >
      <div className="flex min-w-0 items-center gap-4">
        <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl text-2xl', colors.tile)}>
          {habit.emoji}
        </span>
        <div className="min-w-0">
          <h3 className="truncate font-display text-2xl leading-tight text-bone">{habit.name}</h3>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
            {scheduleLabel(habit.days)} · stake {habit.stake} ·{' '}
            <span className="inline-flex items-center gap-1">
              <Flame size={10} className={streak > 0 ? 'text-amber' : 'text-muted'} />
              {streak} day streak
            </span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {archived ? (
          <button type="button" onClick={onArchive} disabled={busy} className={btnGhost}>
            <RotateCcw size={13} /> Restore
          </button>
        ) : (
          <>
            <button type="button" onClick={onEdit} disabled={busy} className={btnGhost}>
              <Pencil size={13} /> Edit
            </button>
            <button type="button" onClick={onArchive} disabled={busy} className={btnGhost}>
              <Archive size={13} /> Archive
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className={cn(btnGhost, 'text-rose/70 hover:text-rose')}
        >
          <Trash2 size={13} /> Delete
        </button>
      </div>
    </article>
  )
}

export function HabitsPage() {
  const { habits, checkins, addHabit, editHabit, archiveHabit, removeHabit } = useApp()
  const today = todayKey()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Habit | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const active = habits.filter((habit) => !habit.archived_at)
  const archived = habits.filter((habit) => habit.archived_at)
  const totalStake = active.reduce((sum, habit) => sum + habit.stake, 0)
  const bestStreak = active.reduce(
    (best, habit) => Math.max(best, habitStats(habit, checkins, today).currentStreak),
    0,
  )

  const run = async (id: number, action: () => Promise<void>) => {
    setError(null)
    setBusyId(id)
    try {
      await action()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusyId(null)
    }
  }

  const submit = async (input: NewHabit) => {
    if (editing) await editHabit(editing.id, input)
    else await addHabit(input)
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">The terms</p>
          <h1 className="mt-2 font-display text-[clamp(2.8rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-bone">
            Your <span className="italic text-lime">commitments.</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Each one has a schedule and a stake. Editing the terms does not erase the record.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          className={btnPrimary}
        >
          <Plus size={15} /> New commitment
        </button>
      </header>

      <section className="grid grid-cols-3 gap-3">
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Active</p>
          <p className="mt-1 font-display text-3xl text-bone">{active.length}</p>
        </div>
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Stake on the table</p>
          <p className="mt-1 font-display text-3xl text-bone">{totalStake}</p>
        </div>
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Best streak</p>
          <p className="mt-1 font-display text-3xl text-bone">{bestStreak}</p>
        </div>
      </section>

      {error ? (
        <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</p>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-2xl leading-none text-bone">In force</h2>
        {active.length === 0 ? (
          <div className={cn(cardClass, 'p-6')}>
            <p className="text-sm leading-relaxed text-muted">
              No active commitments. Sign one to give the Enforcer something to do.
            </p>
            <button type="button" onClick={() => setFormOpen(true)} className={cn(btnPrimary, 'mt-4')}>
              <Plus size={15} /> Sign your first commitment
            </button>
          </div>
        ) : (
          active.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              streak={habitStats(habit, checkins, today).currentStreak}
              busy={busyId === habit.id}
              archived={false}
              onEdit={() => {
                setEditing(habit)
                setFormOpen(true)
              }}
              onArchive={() => run(habit.id, () => archiveHabit(habit.id, true))}
              onDelete={() => setDeleteTarget(habit)}
            />
          ))
        )}
      </section>

      {archived.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-2xl leading-none text-muted">Retired</h2>
          {archived.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              streak={0}
              busy={busyId === habit.id}
              archived
              onEdit={() => {
                setEditing(habit)
                setFormOpen(true)
              }}
              onArchive={() => run(habit.id, () => archiveHabit(habit.id, false))}
              onDelete={() => setDeleteTarget(habit)}
            />
          ))}
        </section>
      ) : null}

      <HabitForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        initial={editing}
        onSubmit={submit}
      />

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        eyebrow="Permanent"
        title="Tear up the contract?"
      >
        <p className="text-sm leading-relaxed text-muted">
          Deleting <span className="text-bone">{deleteTarget?.name}</span> also removes its check-ins
          and breach history. This cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => setDeleteTarget(null)} className={btnGhost}>
            Keep it
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:bg-bone"
            onClick={() => {
              if (!deleteTarget) return
              const id = deleteTarget.id
              setDeleteTarget(null)
              void run(id, () => removeHabit(id))
            }}
          >
            <Trash2 size={14} /> Delete for good
          </button>
        </div>
      </Modal>
    </div>
  )
}
