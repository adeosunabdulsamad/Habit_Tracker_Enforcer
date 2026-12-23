import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { PENANCES } from '../lib/colors'
import { formatShort, relativeDay } from '../lib/dates'
import { errorMessage } from '../lib/backend'
import { cn } from '../lib/ui'
import type { Habit, Strike } from '../lib/types'
import { Button, TextArea } from './Primitives'
import { HabitMark, PenanceMark } from './Marks'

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
    <form onSubmit={handleSubmit} className={cn('penance-form', compact && 'penance-form-compact')}>
      <div className="penance-summary">
        <p className="section-kicker">The breach</p>
        <h3 className="penance-summary-title">
          {habit ? <HabitMark value={habit.emoji} className="penance-summary-mark" /> : null}
          {habit?.name ?? 'A missed commitment'}
        </h3>
        <p className="penance-summary-meta">
          {formatShort(strike.missed_date)} · {relativeDay(strike.missed_date)} · {strike.stake}{' '}
          integrity forfeited
        </p>
      </div>

      <fieldset className="penance-choice">
        <legend className="field-label">Choose your penance</legend>
        <div className={cn('penance-options', compact ? 'penance-options-compact' : '')}>
          {PENANCES.map((entry) => (
            <Button
              variant={penance === entry.key ? 'primary' : 'secondary'}
              key={entry.key}
              type="button"
              onClick={() => setPenance(entry.key)}
              aria-pressed={penance === entry.key}
              className="ui-button--align-left ui-button--plain penance-option"
            >
              <PenanceMark value={entry.key} className="penance-option-mark" />
              <span>{entry.key}</span>
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="field-group">
        <label htmlFor={`penance-note-${strike.id}`} className="field-label">Receipt</label>
        <TextArea
          id={`penance-note-${strike.id}`}
          className="field-control"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="One line: what you did, and when."
        />
      </div>

      {error ? <p role="alert" className="inline-error">{error}</p> : null}

      <div className="form-actions penance-actions">
        {onLogLate ? (
          <Button variant="ghost" type="button" onClick={handleLate} disabled={lateBusy || busy}>
            {lateBusy ? 'Logging…' : 'Log work late'}
          </Button>
        ) : (
          <span className="penance-late-hint">Completed the work? A late log closes the breach.</span>
        )}
        <Button variant="primary" type="submit" disabled={busy || lateBusy}>
          {busy ? 'Serving…' : 'Serve penance'}
          <ArrowRight size={15} aria-hidden="true" />
        </Button>
      </div>
    </form>
  )
}
