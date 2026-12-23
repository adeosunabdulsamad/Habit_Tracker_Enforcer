import { pointsForCheckin } from '../lib/enforcement'
import type { Checkin, Habit, Strike } from '../lib/types'

export function IntegrityChart({
  score,
  habits,
  checkins,
  strikes,
}: {
  score: number
  habits: Habit[]
  checkins: Checkin[]
  strikes: Strike[]
}) {
  const stakes = new Map(habits.map((habit) => [habit.id, habit.stake]))
  const checkinPoints = checkins.map((checkin) =>
    pointsForCheckin(
      checkin.status,
      stakes.get(checkin.habit_id) ?? 10,
      checkin.late,
    ),
  )
  const earned = checkinPoints.reduce((total, points) => total + Math.max(points, 0), 0)
  const skipped = checkinPoints.reduce((total, points) => total + Math.abs(Math.min(points, 0)), 0)
  const forfeited = strikes.reduce((total, strike) => total + strike.stake, 0)
  const losses = skipped + forfeited
  const totalMovement = earned + losses
  const earnedShare = totalMovement === 0 ? 0 : (earned / totalMovement) * 100

  return (
    <figure className="integrity-chart">
      <div className="integrity-score-row">
        <div>
          <p className="metric-label">Integrity score</p>
          <p className="integrity-score">{score.toLocaleString()}</p>
        </div>
        <p className="integrity-equation">
          <span>{earned.toLocaleString()} earned</span>
          <span aria-hidden="true">−</span>
          <span>{losses.toLocaleString()} deducted</span>
        </p>
      </div>
      <div
        className="integrity-track"
        role="img"
        aria-label={`Score ${score}. ${earned} points earned and ${losses} points deducted.`}
        title={`${earned} earned points and ${losses} deducted points; net score ${score}.`}
      >
        {totalMovement > 0 ? (
          <>
            <span className="integrity-segment integrity-segment-earned" style={{ width: `${earnedShare}%` }} />
            <span className="integrity-segment integrity-segment-lost" style={{ width: `${100 - earnedShare}%` }} />
          </>
        ) : null}
      </div>
      <div className="integrity-scale" aria-hidden="true">
        <span>0%</span><span>50%</span><span>100%</span>
      </div>
      <figcaption className="integrity-legend">
        <span><i className="legend-swatch legend-swatch-earned" /> Earned points</span>
        <span><i className="legend-swatch legend-swatch-lost" /> Skips and breaches</span>
      </figcaption>
    </figure>
  )
}
