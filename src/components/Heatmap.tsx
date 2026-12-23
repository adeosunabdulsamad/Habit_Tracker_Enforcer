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
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, index) =>
    cells.slice(index * 7, index * 7 + 7),
  )

  return (
    <figure className="heatmap-figure">
      <div className="heatmap-heading">
        <span>12 weeks ago</span>
        <span>Today</span>
      </div>
      <div className="heatmap-grid" role="grid" aria-label="Daily commitment results for the past 12 weeks">
        {weeks.map((week, weekIndex) => (
          <div
            className="heatmap-week"
            role="row"
            aria-label={`7-day period ${weekIndex + 1}`}
            key={week[0]?.date ?? weekIndex}
          >
            {week.map((cell) => {
              const status =
                cell.scheduled === 0
                  ? 'rest'
                  : cell.missed > 0
                    ? 'breach'
                    : cell.done === cell.scheduled
                      ? 'kept'
                      : cell.done > 0
                        ? 'partial'
                        : cell.skipped > 0
                          ? 'skipped'
                          : 'pending'
              const detail =
                `${formatShort(cell.date)}: ${cell.done} of ${cell.scheduled} done, ` +
                `${cell.skipped} skipped, ${cell.missed} missed`
              return (
                <div
                  key={cell.date}
                  role="gridcell"
                  tabIndex={0}
                  title={`${detail} · ${status}`}
                  aria-label={`${detail}. ${status}.`}
                  className={cn('heatmap-cell', `heatmap-cell--${status}`)}
                />
              )
            })}
          </div>
        ))}
      </div>
      <figcaption className="heatmap-legend">
        <span><i className="heatmap-key heatmap-key--kept" /> Kept</span>
        <span><i className="heatmap-key heatmap-key--partial" /> Partial</span>
        <span><i className="heatmap-key heatmap-key--skipped" /> Skipped</span>
        <span><i className="heatmap-key heatmap-key--breach" /> Breach</span>
        <span><i className="heatmap-key heatmap-key--rest" /> Rest day</span>
      </figcaption>
    </figure>
  )
}
