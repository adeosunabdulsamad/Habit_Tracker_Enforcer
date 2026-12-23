import { addDaysKey, dayOfWeek, todayKey } from './dates'
import { findMissedDates } from './enforcement'
import { backend } from './backend'
import type {
  CalendarLink,
  Checkin,
  CheckinStatus,
  Habit,
  NewHabit,
  Profile,
  Strike,
  StrikeResolution,
} from './types'

interface ApiErrorShape {
  message: string
  code?: string
}

function unwrap<T>(result: { data: T | null; error: ApiErrorShape | null }): T {
  if (result.error) {
    const error = new Error(result.error.message) as Error & { code?: string }
    error.code = result.error.code
    throw error
  }
  return (result.data ?? []) as T
}

/* ---------------------------------- profile --------------------------------- */

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const result = await backend().from('profiles').select('*').eq('id', userId).maybeSingle()
  if (result.error) throw result.error
  return (result.data as Profile | null) ?? null
}

export async function ensureProfile(userId: string, name: string): Promise<Profile> {
  const existing = await fetchProfile(userId)
  if (existing) return existing
  const result = await backend()
    .from('profiles')
    .upsert(
      { id: userId, display_name: name.trim() || 'Operator', enforcement_level: 'strict' },
      { onConflict: 'id' },
    )
    .select('*')
    .single()
  return unwrap<Profile>(result)
}

export async function updateProfile(
  userId: string,
  patch: Partial<Pick<Profile, 'display_name' | 'enforcement_level'>>,
): Promise<Profile> {
  const result = await backend()
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single()
  return unwrap<Profile>(result)
}

/* ----------------------------------- data ----------------------------------- */

export interface Snapshot {
  habits: Habit[]
  checkins: Checkin[]
  strikes: Strike[]
  calendarLinks: CalendarLink[]
}

export async function fetchAll(userId: string): Promise<Snapshot> {
  const [habits, checkins, strikes, calendarLinks] = await Promise.all([
    backend().from('habits').select('*').eq('owner_id', userId).order('created_at', { ascending: true }),
    backend()
      .from('checkins')
      .select('*')
      .eq('owner_id', userId)
      .order('checkin_date', { ascending: false }),
    backend().from('strikes').select('*').eq('owner_id', userId).order('missed_date', { ascending: false }),
    backend()
      .from('calendar_links')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true }),
  ])
  return {
    habits: unwrap<Habit[]>(habits),
    checkins: unwrap<Checkin[]>(checkins),
    strikes: unwrap<Strike[]>(strikes),
    calendarLinks: unwrap<CalendarLink[]>(calendarLinks),
  }
}

/**
 * Makes the database match the rules: past scheduled days without a check-in
 * become strikes, and unresolved strikes that now have a check-in are closed.
 * Returns true when something changed so the caller can refetch.
 */
export async function reconcile(snapshot: Snapshot): Promise<boolean> {
  const today = todayKey()
  const existing = new Set(snapshot.strikes.map((s) => `${s.habit_id}:${s.missed_date}`))
  const inserts: Array<{ habit_id: number; missed_date: string; stake: number }> = []

  for (const habit of snapshot.habits) {
    const checked = new Set(
      snapshot.checkins.filter((c) => c.habit_id === habit.id).map((c) => c.checkin_date),
    )
    for (const date of findMissedDates(habit, checked, today)) {
      const key = `${habit.id}:${date}`
      if (!existing.has(key)) inserts.push({ habit_id: habit.id, missed_date: date, stake: habit.stake })
    }
  }

  const checkinByKey = new Map(
    snapshot.checkins.map((c) => [`${c.habit_id}:${c.checkin_date}`, c] as const),
  )
  const toResolve = snapshot.strikes.filter(
    (strike) => !strike.resolved && checkinByKey.has(`${strike.habit_id}:${strike.missed_date}`),
  )

  let changed = false

  if (inserts.length > 0) {
    const result = await backend().from('strikes').insert(inserts).select('id')
    // A concurrent load may have inserted the same strike; the unique constraint
    // refused the batch, so refetch and let the state converge.
    if (result.error && result.error.code !== 'WRITE_CONFLICT' && result.error.code !== '23505') {
      throw result.error
    }
    changed = true
  }

  if (toResolve.length > 0) {
    await Promise.all(
      toResolve.map((strike) => {
        const checkin = checkinByKey.get(`${strike.habit_id}:${strike.missed_date}`)!
        return resolveStrikeRow(
          strike.id,
          checkin.status === 'done' ? 'late' : 'forgiven',
          checkin.status === 'done' ? 'Logged late.' : 'Skipped in advance.',
        )
      }),
    )
    changed = true
  }

  return changed
}

/* ---------------------------------- habits ---------------------------------- */

export async function createHabit(input: NewHabit): Promise<Habit> {
  const result = await backend()
    .from('habits')
    .insert({
      name: input.name.trim(),
      emoji: input.emoji,
      color: input.color,
      days: input.days,
      stake: input.stake,
      start_date: todayKey(),
    })
    .select('*')
    .single()
  return unwrap<Habit>(result)
}

export async function updateHabit(id: number, input: NewHabit): Promise<Habit> {
  const result = await backend()
    .from('habits')
    .update({
      name: input.name.trim(),
      emoji: input.emoji,
      color: input.color,
      days: input.days,
      stake: input.stake,
    })
    .eq('id', id)
    .select('*')
    .single()
  return unwrap<Habit>(result)
}

export async function setHabitArchived(id: number, archived: boolean): Promise<void> {
  const result = await backend()
    .from('habits')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
  if (result.error) throw result.error
}

export async function deleteHabit(id: number): Promise<void> {
  const result = await backend().from('habits').delete().eq('id', id)
  if (result.error) throw result.error
}

/** Deletes every habit (check-ins and strikes cascade). Used by the settings reset. */
export async function deleteAllHabits(userId: string): Promise<void> {
  const result = await backend().from('habits').delete().eq('owner_id', userId)
  if (result.error) throw result.error
}

/* --------------------------------- check-ins -------------------------------- */

export async function upsertCheckin(
  habitId: number,
  date: string,
  status: CheckinStatus,
  note: string | null,
  late = false,
): Promise<void> {
  const result = await backend()
    .from('checkins')
    .upsert(
      { habit_id: habitId, checkin_date: date, status, note: note?.trim() || null, late },
      { onConflict: 'habit_id,checkin_date' },
    )
    .select('id')
  if (result.error) throw result.error
}

export async function deleteCheckin(habitId: number, date: string): Promise<void> {
  const result = await backend()
    .from('checkins')
    .delete()
    .eq('habit_id', habitId)
    .eq('checkin_date', date)
  if (result.error) throw result.error
}

/* ------------------------------ calendar links ----------------------------- */

export async function fetchCalendarLinks(userId: string): Promise<CalendarLink[]> {
  const result = await backend()
    .from('calendar_links')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
  return unwrap<CalendarLink[]>(result)
}

/** Inserts or replaces the link for a habit. The unique habit_id makes this idempotent. */
export async function saveCalendarLink(
  habitId: number,
  googleEventId: string,
  calendarId = 'primary',
): Promise<CalendarLink> {
  const result = await backend()
    .from('calendar_links')
    .upsert(
      {
        habit_id: habitId,
        google_event_id: googleEventId,
        calendar_id: calendarId,
      },
      { onConflict: 'habit_id' },
    )
    .select('*')
    .single()
  return unwrap<CalendarLink>(result)
}

export async function deleteCalendarLink(habitId: number): Promise<void> {
  const result = await backend().from('calendar_links').delete().eq('habit_id', habitId)
  if (result.error) throw result.error
}

/* ---------------------------------- strikes --------------------------------- */

async function resolveStrikeRow(
  id: number,
  resolution: StrikeResolution,
  note: string | null,
): Promise<void> {
  const result = await backend()
    .from('strikes')
    .update({
      resolved: true,
      resolution,
      resolution_note: note?.trim() || null,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (result.error) throw result.error
}

export async function resolveStrike(
  strike: Strike,
  resolution: 'penance' | 'late',
  note: string,
): Promise<void> {
  if (resolution === 'late') {
    await upsertCheckin(strike.habit_id, strike.missed_date, 'done', 'Logged late.', true)
  }
  await resolveStrikeRow(strike.id, resolution, note)
}

/* ----------------------------------- demo ----------------------------------- */

export async function seedDemoData(userId: string): Promise<void> {
  const today = todayKey()
  // Ten weeks of history makes the heatmap, streak and keep-rate tell a story
  // instead of showing an empty grid.
  const start = addDaysKey(today, -70)

  const inserted = await backend()
    .from('habits')
    .insert([
      { name: 'Deep work block', emoji: '🧠', color: 'lime', days: [1, 2, 3, 4, 5], stake: 20, start_date: start },
      { name: 'Morning run', emoji: '🏃', color: 'amber', days: [0, 1, 2, 3, 4, 5, 6], stake: 10, start_date: start },
      { name: 'Read 20 pages', emoji: '📚', color: 'sky', days: [0, 1, 2, 3, 4, 5, 6], stake: 5, start_date: start },
    ])
    .select('*')
  const habits = unwrap<Habit[]>(inserted)

  const pastDays: string[] = []
  for (let day = start; day < today; day = addDaysKey(day, 1)) pastDays.push(day)

  const checkinRows: Array<{
    habit_id: number
    checkin_date: string
    status: CheckinStatus
    note: string | null
  }> = []
  const strikeRows: Array<{ habit_id: number; missed_date: string; stake: number }> = []

  for (const habit of habits) {
    const scheduled = pastDays.filter((day) => habit.days.includes(dayOfWeek(day)))

    if (habit.name === 'Deep work block') {
      // The last two scheduled weekdays are breaches: a Strict operator opens
      // the demo in lockdown. Everything older is accounted for, so the
      // reconciliation adds nothing else.
      const breaches = new Set(scheduled.slice(-2))
      scheduled.forEach((day, index) => {
        if (breaches.has(day)) {
          strikeRows.push({ habit_id: habit.id, missed_date: day, stake: habit.stake })
        } else if (index % 11 === 6) {
          checkinRows.push({
            habit_id: habit.id,
            checkin_date: day,
            status: 'skipped',
            note: 'A meeting swallowed the block. Planned, not forgotten.',
          })
        } else {
          checkinRows.push({ habit_id: habit.id, checkin_date: day, status: 'done', note: null })
        }
      })
    } else if (habit.name === 'Read 20 pages') {
      // One recent planned skip, with a reason on the record.
      const skipDay = scheduled[Math.max(0, scheduled.length - 4)]
      for (const day of scheduled) {
        if (day === skipDay) {
          checkinRows.push({
            habit_id: habit.id,
            checkin_date: day,
            status: 'skipped',
            note: 'Travel day — planes and books do not mix.',
          })
        } else {
          checkinRows.push({ habit_id: habit.id, checkin_date: day, status: 'done', note: null })
        }
      }
    } else {
      scheduled.forEach((day, index) => {
        if (index === 12) {
          checkinRows.push({
            habit_id: habit.id,
            checkin_date: day,
            status: 'skipped',
            note: 'Recovery day. The legs voted unanimously.',
          })
        } else {
          checkinRows.push({ habit_id: habit.id, checkin_date: day, status: 'done', note: null })
        }
      })
    }
  }

  if (checkinRows.length > 0) {
    const result = await backend().from('checkins').insert(checkinRows).select('id')
    if (result.error) throw result.error
  }
  if (strikeRows.length > 0) {
    const result = await backend().from('strikes').insert(strikeRows).select('id')
    if (result.error) throw result.error
  }

  await updateProfile(userId, { enforcement_level: 'strict' })
}

export function demoCredentials(): { email: string; password: string; name: string } {
  const random = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
  return {
    email: `demo-${Date.now()}-${random}@example.com`,
    password: `Demo-${crypto.randomUUID()}!`,
    name: 'Demo Operator',
  }
}
