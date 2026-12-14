import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { EMOJI_PRESETS, HABIT_COLORS } from '../lib/colors'
import { ALL_DAYS, WEEKDAYS, WEEKDAYS_ONLY, scheduleLabel } from '../lib/dates'
import { errorMessage } from '../lib/backend'
import { cn, btnGhost, btnPrimary, inputClass, labelClass } from '../lib/ui'
import type { Habit, HabitColor, NewHabit } from '../lib/types'
import { Modal } from './Modal'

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
  const [color, setColor] = useState<HabitColor>('lime')
  const [days, setDays] = useState<number[]>(ALL_DAYS)
  const [customMode, setCustomMode] = useState(false)
  const [stake, setStake] = useState(10)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setEmoji(initial?.emoji ?? EMOJI_PRESETS[0])
    setColor(initial?.color ?? 'lime')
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
      await onSubmit({ name: name.trim(), emoji, color, days, stake })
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
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className={labelClass} htmlFor="habit-name">
            Commitment
          </label>
          <input
            id="habit-name"
            className={cn(inputClass, 'mt-2')}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. 90 minutes of deep work"
            maxLength={80}
            autoFocus
          />
        </div>

        <div>
          <p className={labelClass}>Mark</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EMOJI_PRESETS.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setEmoji(entry)}
                aria-label={`Use ${entry}`}
                aria-pressed={emoji === entry}
                className={cn(
                  'grid size-10 place-items-center rounded-xl border text-xl transition',
                  emoji === entry
                    ? 'border-lime bg-lime/10'
                    : 'border-line bg-ink hover:border-bone/40',
                )}
              >
                {entry}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className={labelClass}>Accent</p>
            <div className="mt-2 flex gap-2">
              {(Object.keys(HABIT_COLORS) as HabitColor[]).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setColor(entry)}
                  aria-label={HABIT_COLORS[entry].label}
                  aria-pressed={color === entry}
                  className={cn(
                    'size-8 rounded-full border-2 transition',
                    HABIT_COLORS[entry].dot,
                    color === entry ? 'border-bone' : 'border-transparent opacity-60 hover:opacity-100',
                  )}
                />
              ))}
            </div>
          </div>

          <div>
            <p className={labelClass}>Stake per missed day</p>
            <div className="mt-2 flex gap-1.5">
              {STAKES.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setStake(entry)}
                  aria-pressed={stake === entry}
                  className={cn(
                    'flex-1 rounded-xl border px-2 py-2 font-mono text-xs transition',
                    stake === entry
                      ? 'border-lime bg-lime/10 text-lime'
                      : 'border-line bg-ink text-muted hover:border-bone/40',
                  )}
                >
                  {entry}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className={labelClass}>Schedule</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              {scheduleLabel(days)}
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRESETS.map((entry) => (
              <button
                key={entry.key}
                type="button"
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
                className={cn(
                  'rounded-full border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] transition',
                  preset === entry.key
                    ? 'border-lime bg-lime/10 text-lime'
                    : 'border-line text-muted hover:border-bone/40 hover:text-bone',
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>

          {preset === 'custom' ? (
            <div className="mt-3 flex gap-1.5">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  aria-pressed={days.includes(day.value)}
                  aria-label={day.label}
                  className={cn(
                    'grid size-10 flex-1 place-items-center rounded-xl border font-mono text-xs transition',
                    days.includes(day.value)
                      ? 'border-lime bg-lime/10 text-lime'
                      : 'border-line text-muted hover:border-bone/40',
                  )}
                >
                  {day.short}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-4 border-t border-line pt-5">
          <p className="max-w-[22rem] text-xs leading-relaxed text-muted">
            Every missed scheduled day becomes a breach and costs{' '}
            <span className="text-bone">{stake} integrity</span>. Breaches can only be cleared with a
            penance or a late log.
          </p>
          <div className="flex shrink-0 items-center gap-3">
            <button type="button" onClick={onClose} className={btnGhost}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary} disabled={busy}>
              <Check size={15} />
              {busy ? 'Saving…' : initial ? 'Save terms' : 'Sign it'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
