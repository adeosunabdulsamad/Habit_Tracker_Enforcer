import { describe, expect, it } from 'vitest'
import { ALL_DAYS, WEEKDAYS_ONLY } from './dates'
import {
  buildHabitEvent,
  buildRRule,
  firstScheduledDate,
  habitEventId,
  HABIT_EVENT_REMINDER_MINUTES,
} from './calendarEvent'

const habit = {
  id: 12,
  name: 'Deep work block',
  days: WEEKDAYS_ONLY,
  stake: 20,
  start_date: '2026-12-16',
}

describe('buildRRule', () => {
  it('builds a daily rule for every day', () => {
    expect(buildRRule(ALL_DAYS)).toBe('RRULE:FREQ=DAILY')
  })

  it('builds a weekday rule for weekdays', () => {
    expect(buildRRule(WEEKDAYS_ONLY)).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR')
  })

  it('builds a weekend rule for weekends', () => {
    expect(buildRRule([0, 6])).toBe('RRULE:FREQ=WEEKLY;BYDAY=SA,SU')
  })

  it('builds a custom weekday list in stable Monday-first order', () => {
    expect(buildRRule([5, 1, 3])).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR')
    expect(buildRRule([0, 2, 4, 6])).toBe('RRULE:FREQ=WEEKLY;BYDAY=TU,TH,SA,SU')
  })

  it('deduplicates repeated days', () => {
    expect(buildRRule([1, 1, 3, 3, 5])).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR')
  })

  it('builds a single-day rule', () => {
    expect(buildRRule([0])).toBe('RRULE:FREQ=WEEKLY;BYDAY=SU')
    expect(buildRRule([4])).toBe('RRULE:FREQ=WEEKLY;BYDAY=TH')
  })

  it('rejects an empty schedule', () => {
    expect(() => buildRRule([])).toThrow(/at least one/i)
  })

  it('rejects invalid weekday values', () => {
    expect(() => buildRRule([7])).toThrow(/invalid weekday/i)
    expect(() => buildRRule([-1])).toThrow(/invalid weekday/i)
    expect(() => buildRRule([1.5])).toThrow(/invalid weekday/i)
  })
})

describe('firstScheduledDate', () => {
  it('returns the start date when it is scheduled', () => {
    expect(firstScheduledDate(ALL_DAYS, '2026-12-16')).toBe('2026-12-16')
    expect(firstScheduledDate([3], '2026-12-16')).toBe('2026-12-16')
  })

  it('advances to the next scheduled weekday', () => {
    // 2026-12-19 is a Saturday; the next weekday is Monday the 21st.
    expect(firstScheduledDate([1, 2, 3, 4, 5], '2026-12-19')).toBe('2026-12-21')
  })

  it('advances across a week boundary for weekends', () => {
    // 2026-12-16 is a Wednesday; the next weekend day is Saturday the 19th.
    expect(firstScheduledDate([0, 6], '2026-12-16')).toBe('2026-12-19')
  })
})

describe('habitEventId', () => {
  it('uses only characters Google accepts', () => {
    for (const id of [0, 1, 12, 255, 999999]) {
      expect(habitEventId(id)).toMatch(/^[a-v0-9]{5,1024}$/)
    }
  })

  it('rejects negative or fractional ids', () => {
    expect(() => habitEventId(-1)).toThrow()
    expect(() => habitEventId(1.5)).toThrow()
  })
})

describe('buildHabitEvent', () => {
  it('builds a recurring, timed event with a 10-minute reminder', () => {
    const event = buildHabitEvent(habit, { timeZone: 'Europe/London', eventId: 'hbenforcerc' })
    expect(event.id).toBe('hbenforcerc')
    expect(event.summary).toBe('Deep work block')
    expect(event.start).toEqual({ dateTime: '2026-12-16T09:00:00', timeZone: 'Europe/London' })
    expect(event.end).toEqual({ dateTime: '2026-12-16T09:30:00', timeZone: 'Europe/London' })
    expect(event.recurrence).toEqual(['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'])
    expect(event.reminders).toEqual({
      useDefault: false,
      overrides: [{ method: 'popup', minutes: HABIT_EVENT_REMINDER_MINUTES }],
    })
    expect(event.reminders.overrides[0].minutes).toBe(10)
    expect(event.extendedProperties?.private?.habitEnforcerHabitId).toBe('12')
    expect(event.description).toContain('20 integrity')
  })

  it('uses the next scheduled date for the start of the series', () => {
    const event = buildHabitEvent(
      { ...habit, id: 3, days: [1, 2, 3, 4, 5], start_date: '2026-12-19' },
      { timeZone: 'America/New_York' },
    )
    expect(event.start.dateTime).toBe('2026-12-21T09:00:00')
    expect(event.end.dateTime).toBe('2026-12-21T09:30:00')
    expect(event.recurrence).toEqual(['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'])
  })

  it('falls back to UTC when no time zone is supplied', () => {
    const event = buildHabitEvent(habit)
    expect(event.start.timeZone).toBe('UTC')
    expect(event.end.timeZone).toBe('UTC')
  })

  it('rejects an empty name or an out-of-range stake', () => {
    expect(() => buildHabitEvent({ ...habit, name: '  ' })).toThrow(/name/i)
    expect(() => buildHabitEvent({ ...habit, stake: 0 })).toThrow(/stake/i)
    expect(() => buildHabitEvent({ ...habit, stake: 101 })).toThrow(/stake/i)
  })
})
