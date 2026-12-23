import { useState } from 'react'
import { Archive, Flame, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { HabitForm } from '../components/HabitForm'
import { Modal } from '../components/Modal'
import { Button, Card, EmptyState } from '../components/Primitives'
import { HabitMark } from '../components/Marks'
import { errorMessage } from '../lib/backend'
import { scheduleLabel, todayKey } from '../lib/dates'
import { habitStats } from '../lib/enforcement'
import { cn } from '../lib/ui'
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
  return (
    <Card as="article" className={cn('commitment-row', archived && 'commitment-row-archived')}>
      <div className="commitment-row-main">
        <HabitMark value={habit.emoji} className="commitment-mark" />
        <div className="commitment-copy">
          <h3 className="commitment-name">{habit.name}</h3>
          <p className="commitment-meta">
            <span>{scheduleLabel(habit.days)}</span>
            <span>{habit.stake} points at stake</span>
            <span className="commitment-streak">
              <Flame size={14} aria-hidden="true" /> {streak} day streak
            </span>
          </p>
        </div>
      </div>
      <div className="commitment-actions">
        {archived ? (
          <Button variant="secondary" type="button" onClick={onArchive} disabled={busy}>
            <RotateCcw size={15} aria-hidden="true" /> Restore
          </Button>
        ) : (
          <>
            <Button variant="secondary" type="button" onClick={onEdit} disabled={busy}>
              <Pencil size={15} aria-hidden="true" /> Edit
            </Button>
            <Button variant="ghost" type="button" onClick={onArchive} disabled={busy}>
              <Archive size={15} aria-hidden="true" /> Archive
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="commitment-delete"
        >
          <Trash2 size={15} aria-hidden="true" /> Delete
        </Button>
      </div>
    </Card>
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

  const startNew = () => {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="page commitments-page">
      <header className="page-header">
        <div>
          <p className="page-kicker">The terms you set</p>
          <h1 className="page-title">Commitments</h1>
          <p className="page-description">
            Keep the schedule and stake clear. Editing a commitment does not erase its history.
          </p>
        </div>
        <Button variant="primary" type="button" onClick={startNew}>
          <Plus size={17} aria-hidden="true" /> New commitment
        </Button>
      </header>

      <Card className="commitment-summary">
        <span><strong>{active.length}</strong> active</span>
        <span><strong>{totalStake}</strong> points at stake</span>
        <span><strong>{bestStreak}</strong> day best streak</span>
      </Card>

      {error ? <p role="alert" className="inline-error">{error}</p> : null}

      <section className="commitment-section" aria-labelledby="active-commitments">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Current plan</p>
            <h2 id="active-commitments" className="section-title">In force <span>{active.length}</span></h2>
          </div>
        </div>
        {active.length === 0 ? (
          <Card className="empty-panel">
            <EmptyState
              icon={Plus}
              title="No active commitments"
              description="Add one clear, achievable promise to begin building your record."
            >
              <Button variant="primary" type="button" onClick={startNew}>
                <Plus size={16} aria-hidden="true" /> Add a commitment
              </Button>
            </EmptyState>
          </Card>
        ) : (
          <div className="commitment-list">
            {active.map((habit) => (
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
            ))}
          </div>
        )}
      </section>

      {archived.length > 0 ? (
        <section className="commitment-section" aria-labelledby="retired-commitments">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Past plan</p>
              <h2 id="retired-commitments" className="section-title">Archived <span>{archived.length}</span></h2>
            </div>
          </div>
          <div className="commitment-list">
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
          </div>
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
        eyebrow="Permanent action"
        title="Delete this commitment?"
      >
        <p className="dialog-copy">
          Deleting <strong>{deleteTarget?.name}</strong> also removes its check-ins and breach history.
          This cannot be undone.
        </p>
        <div className="form-actions">
          <Button variant="ghost" type="button" onClick={() => setDeleteTarget(null)}>
            Keep commitment
          </Button>
          <Button
            variant="danger"
            type="button"
            onClick={() => {
              if (!deleteTarget) return
              const id = deleteTarget.id
              setDeleteTarget(null)
              void run(id, () => removeHabit(id))
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> Delete permanently
          </Button>
        </div>
      </Modal>
    </div>
  )
}
