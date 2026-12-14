import { describe, expect, it } from 'vitest'
import {
  buildHeatmap,
  computeIntegrity,
  findMissedDates,
  habitStats,
  isScheduled,
  lockdownState,
} from './enforcement'
import type { Checkin, Habit, Strike } from './types'

const TODAY = '2026-12-15' // Tuesday

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 1,
    owner_id: 'user-1',
    name: 'Deep work',
    emoji: '🧠',
    color: 'lime',
    days: [0, 1, 2, 3, 4, 5, 6],
    stake: 10,
    start_date: '2026-12-01',
    archived_at: null,
    created_at: '2026-12-01T08:00:00Z',
    ...overrides,
  }
}

function checkin(date: string, status: Checkin['status'] = 'done', habitId = 1): Checkin {
  return {
    id: Math.random(),
    owner_id: 'user-1',
    habit_id: habitId,
    checkin_date: date,
    status,
    late: false,
    note: null,
    created_at: `${date}T08:00:00Z`,
  }
}

function strike(date: string, resolved = false, stake = 10): Strike {
  return {
    id: Math.random(),
    owner_id: 'user-1',
    habit_id: 1,
    missed_date: date,
    stake,
    resolved,
    resolution: resolved ? 'penance' : null,
    resolution_note: null,
    resolved_at: resolved ? `${date}T20:00:00Z` : null,
    created_at: `${date}T20:00:00Z`,
  }
}

describe('isScheduled', () => {
  it('respects the day list, the start date and archival', () => {
    const weekdays = habit({ days: [1, 2, 3, 4, 5] })
    expect(isScheduled(weekdays, '2026-12-15')).toBe(true) // Tuesday
    expect(isScheduled(weekdays, '2026-12-13')).toBe(false) // Sunday
    expect(isScheduled(weekdays, '2026-11-30')).toBe(false) // before start
    expect(isScheduled(habit({ archived_at: '2026-12-10T12:00:00Z' }), '2026-12-11')).toBe(false)
  })
})

describe('findMissedDates', () => {
  it('flags past scheduled days with no check-in, never today', () => {
    const checked = new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
    expect(findMissedDates(habit({ start_date: '2026-12-10' }), checked, TODAY)).toEqual([
      '2026-12-14',
    ])
  })

  it('treats a skip as accounted for', () => {
    const checked = new Set(['2026-12-14'])
    expect(findMissedDates(habit({ start_date: '2026-12-14' }), checked, TODAY)).toEqual([])
  })

  it('only looks at the trailing window', () => {
    const missed = findMissedDates(habit({ start_date: '2026-01-01' }), new Set(), TODAY, 3)
    expect(missed).toEqual(['2026-12-12', '2026-12-13', '2026-12-14'])
  })
})

describe('habitStats', () => {
  it('counts a streak through a pending today', () => {
    const stats = habitStats(
      habit(),
      ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].map((date) =>
        checkin(date),
      ),
      TODAY,
    )
    expect(stats.currentStreak).toBe(5)
    expect(stats.completionRate).toBeCloseTo(5 / 14, 2)
  })

  it('extends the streak when today is done', () => {
    const stats = habitStats(habit(), [checkin('2026-12-14'), checkin('2026-12-15')], TODAY)
    expect(stats.currentStreak).toBe(2)
  })

  it('breaks the streak on a skip today', () => {
    const stats = habitStats(
      habit(),
      [checkin('2026-12-14'), checkin('2026-12-15', 'skipped')],
      TODAY,
    )
    expect(stats.currentStreak).toBe(0)
  })
})

describe('lockdownState', () => {
  it('locks strict mode on the second unresolved breach', () => {
    expect(lockdownState('strict', [strike('2026-12-13')]).locked).toBe(false)
    expect(lockdownState('strict', [strike('2026-12-13'), strike('2026-12-14')]).locked).toBe(true)
  })

  it('locks brutal mode on the first breach', () => {
    expect(lockdownState('brutal', [strike('2026-12-14')]).locked).toBe(true)
  })

  it('ignores resolved breaches', () => {
    expect(lockdownState('brutal', [strike('2026-12-14', true)]).locked).toBe(false)
  })
})

describe('computeIntegrity', () => {
  it('adds check-ins, subtracts skips and stakes', () => {
    const score = computeIntegrity(
      [habit({ stake: 10 })],
      [checkin('2026-12-12'), checkin('2026-12-13'), checkin('2026-12-14', 'skipped')],
      [strike('2026-12-11', false, 10)],
    )
    expect(score).toBe(10 + 10 - 5 - 10)
  })

  it('does not award points for a late log', () => {
    const late = { ...checkin('2026-12-14'), late: true }
    expect(computeIntegrity([habit()], [late], [strike('2026-12-14', true)])).toBe(-10)
  })
})

describe('buildHeatmap', () => {
  it('aggregates each day across habits', () => {
    const cells = buildHeatmap(
      [habit({ id: 1 }), habit({ id: 2 })],
      [checkin('2026-12-14', 'done', 1)],
      [strike('2026-12-14')],
      TODAY,
      1,
    )
    const yesterday = cells.find((cell) => cell.date === '2026-12-14')
    expect(yesterday).toMatchObject({ scheduled: 2, done: 1, missed: 1 })
    expect(cells).toHaveLength(7)
  })
})
