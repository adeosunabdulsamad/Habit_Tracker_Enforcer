import { addDaysKey, dayOfWeek } from './dates'
import type { Habit } from './types'

/** The only Google OAuth scope this app requests. */
export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

export const DEFAULT_GOOGLE_CALENDAR_ID = 'primary'
export const HABIT_EVENT_START_TIME = '09:00:00'
export const HABIT_EVENT_END_TIME = '09:30:00'
export const HABIT_EVENT_REMINDER_MINUTES = 10
export const FALLBACK_TIME_ZONE = 'UTC'

export interface GoogleCalendarEventDateTime {
  dateTime: string
  timeZone: string
}

export interface GoogleCalendarEventReminder {
  method: 'popup' | 'email'
  minutes: number
}

export interface GoogleCalendarEvent {
  id?: string
  status?: string
  summary: string
  description?: string
  start: GoogleCalendarEventDateTime
  end: GoogleCalendarEventDateTime
  recurrence: string[]
  reminders: {
    useDefault: boolean
    overrides: GoogleCalendarEventReminder[]
  }
  extendedProperties?: {
    private?: Record<string, string>
  }
  htmlLink?: string
  [key: string]: unknown
}

export type HabitSchedule = Pick<Habit, 'id' | 'name' | 'days' | 'stake' | 'start_date'>

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const
/** Monday-first order keeps BYDAY stable and easy to read. */
const RRULE_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

function validDays(days: number[]): number[] {
  const unique = new Set<number>()
  for (const day of days) {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      throw new Error(`Invalid weekday: ${String(day)}`)
    }
    unique.add(day)
  }
  if (unique.size === 0) throw new Error('A commitment needs at least one scheduled day.')
  return RRULE_DAY_ORDER.filter((day) => unique.has(day))
}

/**
 * Pure RRULE builder for a habit's weekday schedule.
 * Every day uses FREQ=DAILY; every other schedule uses a weekly BYDAY list.
 */
export function buildRRule(days: number[]): string {
  const ordered = validDays(days)
  if (ordered.length === 7) return 'RRULE:FREQ=DAILY'
  return `RRULE:FREQ=WEEKLY;BYDAY=${ordered.map((day) => DAY_CODES[day]).join(',')}`
}

/** First scheduled local date on or after `startDateKey` (YYYY-MM-DD). */
export function firstScheduledDate(days: number[], startDateKey: string): string {
  const scheduled = new Set(validDays(days))
  let date = startDateKey
  for (let offset = 0; offset < 7; offset += 1) {
    if (scheduled.has(dayOfWeek(date))) return date
    date = addDaysKey(date, 1)
  }
  throw new Error('Could not find a scheduled day in the next week.')
}

/** Stable Google event ID base. Google allows lowercase letters a-v and digits. */
export function habitEventId(habitId: number): string {
  if (!Number.isInteger(habitId) || habitId < 0) {
    throw new Error(`Invalid habit id: ${String(habitId)}`)
  }
  return `hbenforcer${habitId.toString(16)}`
}

/** Local IANA time zone of the browser, with a safe fallback. */
export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_TIME_ZONE
  } catch {
    return FALLBACK_TIME_ZONE
  }
}

/**
 * Recurring Google Calendar event for a habit. Events are timed at 09:00–09:30
 * in the user's local time zone with a single 10-minute popup reminder.
 */
export function buildHabitEvent(
  habit: HabitSchedule,
  options: { timeZone?: string; eventId?: string } = {},
): GoogleCalendarEvent {
  if (!habit.name.trim()) throw new Error('A commitment needs a name.')
  if (!Number.isInteger(habit.stake) || habit.stake < 1 || habit.stake > 100) {
    throw new Error(`Invalid stake: ${String(habit.stake)}`)
  }
  const timeZone = options.timeZone?.trim() || FALLBACK_TIME_ZONE
  const date = firstScheduledDate(habit.days, habit.start_date)
  return {
    ...(options.eventId ? { id: options.eventId } : {}),
    summary: habit.name.trim(),
    description: `Habit Enforcer commitment — ${habit.stake} integrity at stake per missed scheduled day.`,
    start: { dateTime: `${date}T${HABIT_EVENT_START_TIME}`, timeZone },
    end: { dateTime: `${date}T${HABIT_EVENT_END_TIME}`, timeZone },
    recurrence: [buildRRule(habit.days)],
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: HABIT_EVENT_REMINDER_MINUTES }],
    },
    extendedProperties: {
      private: { habitEnforcerHabitId: String(habit.id) },
    },
  }
}
