import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { PENANCES } from '../lib/colors'
import { formatShort, relativeDay } from '../lib/dates'
import { errorMessage } from '../lib/backend'
import { cn, btnGhost, btnPrimary, inputClass } from '../lib/ui'
import type { Habit, Strike } from '../lib/types'

interface PenanceFormProps {
  strike: Strike
  habit?: Habit
  onSubmit: (penance: string, note: string) => Promise<void>
  onLogLate?: () => Promise<void>
  compact?: boolean
}

export function PenanceForm({ strike, habit, onSubmit, onLogLate, compact }: PenanceFormProps) {
  const [penance, setPenance] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [lateBusy, setLateBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!penance) {
      setError('Pick a penance first.')
      return
    }
    if (!note.trim()) {
      setError('Write one line about what you did.')
      return
    }
    setBusy(true)
    try {
      await onSubmit(penance, note.trim())
      setPenance(null)
      setNote('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  const handleLate = async () => {
    if (!onLogLate) return
    setError(null)
    setLateBusy(true)
    try {
      await onLogLate()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLateBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-2xl border border-line bg-ink/60 p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">The breach</p>
        <p className="mt-1.5 font-display text-2xl leading-tight text-bone">
          {habit ? `${habit.emoji} ${habit.name}` : 'A missed commitment'}
        </p>
        <p className="mt-1 font-mono text-[11px] text-muted">
          {formatShort(strike.missed_date)} · {relativeDay(strike.missed_date)} · {strike.stake}{' '}
          integrity forfeited
        </p>
      </div>

      <div>
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
          Choose your penance
        </p>
        <div className={cn('grid gap-2', compact ? 'grid-cols-1' : 'grid-cols-2')}>
          {PENANCES.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => setPenance(entry.key)}
              aria-pressed={penance === entry.key}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition',
                penance === entry.key
                  ? 'border-lime bg-lime/10 text-bone'
                  : 'border-line bg-ink/40 text-muted hover:border-bone/40 hover:text-bone',
              )}
            >
              <span className="text-lg">{entry.emoji}</span>
              <span className="leading-tight">{entry.key}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor={`penance-note-${strike.id}`}
          className="mb-2 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted"
        >
          Receipt
        </label>
        <textarea
          id={`penance-note-${strike.id}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="One line: what you did, and when."
          className={cn(inputClass, 'resize-none')}
        />
      </div>

      {error ? (
        <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {onLogLate ? (
          <button type="button" onClick={handleLate} className={btnGhost} disabled={lateBusy || busy}>
            {lateBusy ? 'Logging…' : 'I actually did it — log it late'}
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className={btnPrimary} disabled={busy || lateBusy}>
          {busy ? 'Serving…' : 'Serve penance'}
          <ArrowRight size={15} />
        </button>
      </div>
    </form>
  )
}
