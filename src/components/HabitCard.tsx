import { useState } from 'react'
import { Check, Flame, RotateCcw, ShieldAlert, SkipForward } from 'lucide-react'
import { errorMessage } from '../lib/backend'
import { scheduleLabel } from '../lib/dates'
import { cn } from '../lib/ui'
import type { Checkin, Habit } from '../lib/types'
import { Badge, Button, Card } from './Primitives'
import { HabitMark } from './Marks'

interface HabitCardProps {
  habit: Habit
  checkin?: Checkin
  streak: number
  onDone: () => Promise<void>
  onSkip: () => void
  onUndo: () => Promise<void>
}

export function HabitCard({ habit, checkin, streak, onDone, onSkip, onUndo }: HabitCardProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const done = checkin?.status === 'done'
  const skipped = checkin?.status === 'skipped'

  const run = async (action: () => Promise<void>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card as="article" className={cn('habit-card', done && 'habit-card-done')}>
      <div className="habit-card-main">
        <HabitMark value={habit.emoji} className="habit-mark" />
        <div className="habit-card-copy">
          <h3 className="habit-name">{habit.name}</h3>
          <p className="habit-schedule">{scheduleLabel(habit.days)}</p>
        </div>
        <div className="habit-streak" title={`${streak} consecutive scheduled days kept`}>
          <Flame size={15} aria-hidden="true" />
          <span>{streak}</span>
          <span className="habit-streak-unit">day streak</span>
        </div>
      </div>

      <div className="habit-card-details">
        <span>Stake <strong>{habit.stake} points</strong></span>
        {done ? (
          <Badge variant="positive"><Check size={14} /> Complete</Badge>
        ) : skipped ? (
          <Badge><SkipForward size={14} /> Planned skip</Badge>
        ) : (
          <Badge><ShieldAlert size={14} /> Not yet complete</Badge>
        )}
      </div>

      {skipped && checkin?.note ? <p className="habit-note">“{checkin.note}”</p> : null}
      {error ? <p role="alert" className="inline-error">{error}</p> : null}

      <div className="habit-card-actions">
        {done || skipped ? (
          <Button variant="ghost" type="button" onClick={() => run(onUndo)} disabled={busy}>
            <RotateCcw size={15} aria-hidden="true" /> Undo check-in
          </Button>
        ) : (
          <>
            <Button variant="ghost" type="button" onClick={onSkip} disabled={busy}>
              Skip with a reason
            </Button>
            <Button variant="primary" type="button" onClick={() => run(onDone)} disabled={busy}>
              <Check size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Mark complete'}
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}
