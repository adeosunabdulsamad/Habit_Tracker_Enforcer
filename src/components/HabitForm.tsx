import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { EMOJI_PRESETS } from '../lib/colors'
import { ALL_DAYS, WEEKDAYS, WEEKDAYS_ONLY, scheduleLabel } from '../lib/dates'
import { errorMessage } from '../lib/backend'
import type { Habit, NewHabit } from '../lib/types'
import { Modal } from './Modal'
import { HabitMark, habitMarkName } from './Marks'
import { Button, Input } from './Primitives'

type Preset = 'every' | 'weekdays' | 'weekends' | 'custom'

const PRESETS: Array<{ key: Preset; label: string; days: number[] }> = [
  { key: 'every', label: 'Every day', days: ALL_DAYS },
  { key: 'weekdays', label: 'Weekdays', days: WEEKDAYS_ONLY },
  { key: 'weekends', label: 'Weekends', days: [0, 6] },
  { key: 'custom', label: 'Custom', days: [] },
]

const STAKES = [5, 10, 20, 50]

function presetOf(days: number[]): Preset {
  const sorted = [...days].sort((a, b) => a - b).join(',')
  if (sorted === ALL_DAYS.join(',')) return 'every'
  if (sorted === WEEKDAYS_ONLY.join(',')) return 'weekdays'
  if (sorted === '0,6') return 'weekends'
  return 'custom'
}

interface HabitFormProps {
  open: boolean
  onClose: () => void
  initial?: Habit | null
  onSubmit: (input: NewHabit) => Promise<void>
}

export function HabitForm({ open, onClose, initial, onSubmit }: HabitFormProps) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJI_PRESETS[0])
  const [days, setDays] = useState<number[]>(ALL_DAYS)
  const [customMode, setCustomMode] = useState(false)
  const [stake, setStake] = useState(10)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setEmoji(initial?.emoji ?? EMOJI_PRESETS[0])
    setDays(initial?.days ?? ALL_DAYS)
    setCustomMode(presetOf(initial?.days ?? ALL_DAYS) === 'custom')
    setStake(initial?.stake ?? 10)
    setError(null)
    setBusy(false)
  }, [open, initial])

  const preset = customMode ? 'custom' : presetOf(days)

  const toggleDay = (day: number) => {
    setDays((current) =>
      current.includes(day) ? current.filter((entry) => entry !== day) : [...current, day],
    )
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Give the commitment a name.')
      return
    }
    if (days.length === 0) {
      setError('Pick at least one day.')
      return
    }
    setBusy(true)
    try {
      await onSubmit({ name: name.trim(), emoji, color: initial?.color ?? 'lime', days, stake })
      onClose()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={initial ? 'Edit commitment' : 'New commitment'}
      title={initial ? 'Change the terms.' : 'Sign a new contract.'}
      wide
    >
      <form onSubmit={handleSubmit} className="habit-form">
        <div className="field-group">
          <label className="field-label" htmlFor="habit-name">Commitment</label>
          <Input
            id="habit-name"
            className="field-control"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. 90 minutes of deep work"
            maxLength={80}
            autoFocus
          />
        </div>

        <fieldset className="habit-choice-group">
          <legend className="field-label">Icon</legend>
          <div className="habit-icon-options">
            {EMOJI_PRESETS.map((entry) => (
              <Button
                key={entry}
                type="button"
                variant={emoji === entry ? 'primary' : 'secondary'}
                onClick={() => setEmoji(entry)}
                aria-label={`Choose ${habitMarkName(entry)} icon`}
                aria-pressed={emoji === entry}
                className="ui-button--icon habit-icon-option"
              >
                <HabitMark value={entry} className="habit-icon-mark" />
              </Button>
            ))}
          </div>
        </fieldset>

        <fieldset className="habit-choice-group">
          <legend className="field-label">Stake per missed day</legend>
          <div className="habit-stake-options">
              {STAKES.map((entry) => (
                <Button
                  key={entry}
                  type="button"
                  variant={stake === entry ? 'primary' : 'secondary'}
                  onClick={() => setStake(entry)}
                  aria-pressed={stake === entry}
                  className="habit-stake-option"
                >
                  {entry}
                </Button>
              ))}
          </div>
        </fieldset>

        <fieldset className="habit-choice-group">
          <legend className="field-label">Schedule</legend>
          <p className="schedule-summary">{scheduleLabel(days)}</p>
          <div className="habit-schedule-options">
            {PRESETS.map((entry) => (
              <Button
                key={entry.key}
                type="button"
                variant={preset === entry.key ? 'primary' : 'secondary'}
                onClick={() => {
                  if (entry.key === 'custom') {
                    setCustomMode(true)
                    if (days.length === 0) setDays(WEEKDAYS_ONLY)
                  } else {
                    setCustomMode(false)
                    setDays(entry.days)
                  }
                }}
                aria-pressed={preset === entry.key}
                className="schedule-preset"
              >
                {entry.label}
              </Button>
            ))}
          </div>

          {preset === 'custom' ? (
            <div className="habit-weekday-options">
              {WEEKDAYS.map((day) => (
                <Button
                  key={day.value}
                  type="button"
                  variant={days.includes(day.value) ? 'primary' : 'secondary'}
                  onClick={() => toggleDay(day.value)}
                  aria-pressed={days.includes(day.value)}
                  aria-label={day.label}
                  className="habit-weekday-option"
                >
                  {day.short}
                </Button>
              ))}
            </div>
          ) : null}
        </fieldset>

        {error ? <p role="alert" className="inline-error">{error}</p> : null}

        <div className="habit-form-footer">
          <p>
            Every missed scheduled day becomes a breach and costs{' '}
            <strong>{stake} integrity</strong>. Breaches can only be cleared with a
            penance or a late log.
          </p>
          <div className="form-actions">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={busy}>
              <Check size={15} />
              {busy ? 'Saving…' : initial ? 'Save terms' : 'Sign it'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
