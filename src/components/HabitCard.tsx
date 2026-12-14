import { useState } from 'react'
import { Check, Flame, RotateCcw, ShieldAlert, SkipForward } from 'lucide-react'
import { HABIT_COLORS } from '../lib/colors'
import { errorMessage } from '../lib/backend'
import { scheduleLabel } from '../lib/dates'
import { cn, btnGhost, btnPrimary, cardClass } from '../lib/ui'
import type { Checkin, Habit } from '../lib/types'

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
  const colors = HABIT_COLORS[habit.color]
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
    <article
      className={cn(
        cardClass,
        'animate-rise relative flex flex-col gap-5 border-l-2 p-5 transition',
        done ? 'border-lime/40 bg-coal/60' : 'hover:border-line/80',
        habit.color === 'lime' && 'border-l-lime',
        habit.color === 'amber' && 'border-l-amber',
        habit.color === 'sky' && 'border-l-sky',
        habit.color === 'rose' && 'border-l-rose',
        habit.color === 'violet' && 'border-l-violet',
        habit.color === 'bone' && 'border-l-bone',
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'grid size-12 shrink-0 place-items-center rounded-xl text-2xl',
              colors.tile,
            )}
          >
            {habit.emoji}
          </span>
          <div className="min-w-0">
            <h3
              className={cn(
                'truncate font-display text-2xl leading-tight',
                done ? 'text-bone/70 line-through decoration-lime/60' : 'text-bone',
              )}
            >
              {habit.name}
            </h3>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
              {scheduleLabel(habit.days)} · {habit.stake} at stake
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
          <Flame size={13} className={streak > 0 ? 'text-amber' : 'text-muted'} />
          <span className="font-mono text-xs text-bone">{streak}</span>
        </div>
      </div>

      {skipped && checkin?.note ? (
        <p className="rounded-xl border border-amber/20 bg-amber/5 px-3 py-2 text-xs leading-relaxed text-amber/90">
          “{checkin.note}”
        </p>
      ) : null}

      {error ? <p className="text-xs text-rose">{error}</p> : null}

      <div className="mt-auto flex items-center justify-between gap-3">
        {done ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-lime">
            <Check size={13} /> Fulfilled
          </span>
        ) : skipped ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-amber">
            <SkipForward size={13} /> Skipped, with a reason
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            <ShieldAlert size={13} /> Unfulfilled
          </span>
        )}

        <div className="flex items-center gap-2">
          {done || skipped ? (
            <button
              type="button"
              onClick={() => run(onUndo)}
              className={btnGhost}
              disabled={busy}
            >
              <RotateCcw size={12} /> Undo
            </button>
          ) : (
            <>
              <button type="button" onClick={onSkip} className={btnGhost} disabled={busy}>
                Skip
              </button>
              <button
                type="button"
                onClick={() => run(onDone)}
                className={cn(btnPrimary, 'px-4 py-2.5')}
                disabled={busy}
              >
                <Check size={15} /> {busy ? 'Saving…' : 'Mark done'}
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
