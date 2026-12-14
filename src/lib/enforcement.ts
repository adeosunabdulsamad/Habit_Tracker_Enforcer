import { addDaysKey, dayOfWeek, daysBetween, maxKey, toDateKey, todayKey } from './dates'
import type { Checkin, EnforcementLevel, Habit, Strike } from './types'

export const POINTS_PER_DONE = 10
export const MISS_LOOKBACK_DAYS = 30

export const ENFORCEMENT: Record<
  EnforcementLevel,
  { label: string; tolerance: number; blurb: string; detail: string }
> = {
  gentle: {
    label: 'Gentle',
    tolerance: 2,
    blurb: 'Room to be human.',
    detail: 'The Enforcer locks the desk after 3 unresolved breaches.',
  },
  strict: {
    label: 'Strict',
    tolerance: 1,
    blurb: 'One free pass. Not two.',
    detail: 'The Enforcer locks the desk after 2 unresolved breaches.',
  },
  brutal: {
    label: 'Brutal',
    tolerance: 0,
    blurb: 'No passes. No excuses.',
    detail: 'The Enforcer locks the desk on the first unresolved breach.',
  },
}

export function isScheduled(habit: Habit, dateKey: string): boolean {
  if (dateKey < habit.start_date) return false
  if (habit.archived_at && dateKey > toDateKey(new Date(habit.archived_at))) return false
  return habit.days.includes(dayOfWeek(dateKey))
}

/** Past scheduled dates with no check-in, newest last. */
export function findMissedDates(
  habit: Habit,
  checkedDates: ReadonlySet<string>,
  today: string = todayKey(),
  lookbackDays = MISS_LOOKBACK_DAYS,
): string[] {
  const start = maxKey(habit.start_date, addDaysKey(today, -lookbackDays))
  const end = addDaysKey(today, -1)
  const missed: string[] = []

  for (let cursor = start; cursor <= end; cursor = addDaysKey(cursor, 1)) {
    if (isScheduled(habit, cursor) && !checkedDates.has(cursor)) missed.push(cursor)
  }
  return missed
}

export interface HabitStats {
  currentStreak: number
  bestStreak: number
  completionRate: number
  scheduledLast30: number
  doneLast30: number
  totalDone: number
}

export function habitStats(
  habit: Habit,
  checkins: readonly Checkin[],
  today: string = todayKey(),
): HabitStats {
  const byDate = new Map<string, Checkin['status']>()
  for (const checkin of checkins) {
    if (checkin.habit_id === habit.id) byDate.set(checkin.checkin_date, checkin.status)
  }

  const todayStatus = byDate.get(today)
  let currentStreak = 0
  let cursor = today
  for (let guard = 0; guard < 400; guard += 1) {
    if (cursor < habit.start_date) break
    if (isScheduled(habit, cursor)) {
      const status = byDate.get(cursor)
      if (status === 'done') currentStreak += 1
      else if (cursor === today && todayStatus === undefined) {
        // Today is still pending: it neither extends nor breaks the streak.
      } else break
    }
    cursor = addDaysKey(cursor, -1)
  }

  let bestStreak = 0
  let run = 0
  const scanStart = maxKey(habit.start_date, addDaysKey(today, -365))
  for (let day = scanStart; day <= today; day = addDaysKey(day, 1)) {
    if (!isScheduled(habit, day)) continue
    const status = byDate.get(day)
    if (status === 'done') {
      run += 1
      bestStreak = Math.max(bestStreak, run)
    } else if (status === 'skipped' || day < today) {
      run = 0
    }
  }

  let scheduledLast30 = 0
  let doneLast30 = 0
  const windowStart = maxKey(habit.start_date, addDaysKey(today, -29))
  for (let day = windowStart; day < today; day = addDaysKey(day, 1)) {
    if (!isScheduled(habit, day)) continue
    scheduledLast30 += 1
    if (byDate.get(day) === 'done') doneLast30 += 1
  }

  let totalDone = 0
  for (const status of byDate.values()) if (status === 'done') totalDone += 1

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    completionRate: scheduledLast30 === 0 ? 0 : doneLast30 / scheduledLast30,
    scheduledLast30,
    doneLast30,
    totalDone,
  }
}

export function pointsForCheckin(
  status: Checkin['status'],
  stake: number,
  late = false,
): number {
  if (status === 'done') return late ? 0 : POINTS_PER_DONE
  return -Math.ceil(stake / 2)
}

export function computeIntegrity(
  habits: readonly Habit[],
  checkins: readonly Checkin[],
  strikes: readonly Strike[],
): number {
  const stakes = new Map(habits.map((habit) => [habit.id, habit.stake]))
  let total = 0
  for (const checkin of checkins) {
    total += pointsForCheckin(checkin.status, stakes.get(checkin.habit_id) ?? 10, checkin.late)
  }
  for (const strike of strikes) total -= strike.stake
  return total
}

export interface LockdownState {
  locked: boolean
  unresolved: Strike[]
  tolerance: number
  excess: number
}

export function lockdownState(
  level: EnforcementLevel,
  strikes: readonly Strike[],
): LockdownState {
  const unresolved = strikes
    .filter((strike) => !strike.resolved)
    .sort((a, b) => (a.missed_date < b.missed_date ? 1 : -1))
  const tolerance = ENFORCEMENT[level].tolerance
  return {
    locked: unresolved.length > tolerance,
    unresolved,
    tolerance,
    excess: Math.max(0, unresolved.length - tolerance),
  }
}

export interface DayCell {
  date: string
  scheduled: number
  done: number
  skipped: number
  missed: number
}

/** One cell per day, aggregating every active habit scheduled that day. */
export function buildHeatmap(
  habits: readonly Habit[],
  checkins: readonly Checkin[],
  strikes: readonly Strike[],
  today: string = todayKey(),
  weeks = 12,
): DayCell[] {
  const doneSet = new Set<string>()
  const skippedSet = new Set<string>()
  for (const checkin of checkins) {
    if (checkin.status === 'done') doneSet.add(`${checkin.habit_id}:${checkin.checkin_date}`)
    else skippedSet.add(`${checkin.habit_id}:${checkin.checkin_date}`)
  }
  const strikeSet = new Set(strikes.map((strike) => `${strike.habit_id}:${strike.missed_date}`))

  const cells: DayCell[] = []
  const start = addDaysKey(today, -(weeks * 7 - 1))
  for (let day = start; day <= today; day = addDaysKey(day, 1)) {
    let scheduled = 0
    let done = 0
    let skipped = 0
    let missed = 0
    for (const habit of habits) {
      if (!isScheduled(habit, day)) continue
      scheduled += 1
      const key = `${habit.id}:${day}`
      if (doneSet.has(key)) done += 1
      else if (skippedSet.has(key)) skipped += 1
      else if (strikeSet.has(key) || day < today) missed += 1
    }
    cells.push({ date: day, scheduled, done, skipped, missed })
  }
  return cells
}

export function strikeAgeInDays(strike: Strike, today: string = todayKey()): number {
  return daysBetween(strike.missed_date, today)
}
