import { buildHeatmap } from '../lib/enforcement'
import { formatShort, todayKey } from '../lib/dates'
import type { Checkin, Habit, Strike } from '../lib/types'
import { cn } from '../lib/ui'

export function Heatmap({
  habits,
  checkins,
  strikes,
}: {
  habits: Habit[]
  checkins: Checkin[]
  strikes: Strike[]
}) {
  const today = todayKey()
  const cells = buildHeatmap(habits, checkins, strikes, today, 12)

  return (
    <div>
      <div className="flex gap-1 overflow-hidden">
        <div className="grid grid-flow-col grid-rows-7 gap-1">
          {cells.map((cell) => {
            const complete = cell.scheduled > 0 && cell.done === cell.scheduled
            const partial = cell.done > 0 && !complete
            const pendingToday =
              cell.date === today && cell.done === 0 && cell.skipped === 0 && cell.scheduled > 0
            return (
              <div
                key={cell.date}
                title={`${formatShort(cell.date)} — ${cell.done}/${cell.scheduled} done`}
                aria-label={`${formatShort(cell.date)}: ${cell.done} of ${cell.scheduled} done`}
                className={cn(
                  'size-3 rounded-[3px] transition hover:ring-1 hover:ring-bone/60',
                  cell.scheduled === 0 && 'bg-slate',
                  complete && 'bg-lime',
                  partial && 'bg-lime/45',
                  !complete && !partial && cell.scheduled > 0 && !pendingToday && 'bg-rose/55',
                  pendingToday && 'bg-line',
                )}
              />
            )
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-lime" /> kept
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-lime/45" /> partial
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-rose/55" /> breach
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-slate" /> rest
        </span>
      </div>
    </div>
  )
}
