export type EnforcementLevel = 'gentle' | 'strict' | 'brutal'
export type HabitColor = 'lime' | 'amber' | 'sky' | 'rose' | 'violet' | 'bone'
export type CheckinStatus = 'done' | 'skipped'
export type StrikeResolution = 'penance' | 'late' | 'forgiven'

export interface Profile {
  id: string
  display_name: string
  enforcement_level: EnforcementLevel
  created_at: string
  updated_at: string
}

export interface Habit {
  id: number
  owner_id: string
  name: string
  emoji: string
  color: HabitColor
  /** 0 = Sunday … 6 = Saturday, in the user's local time zone. */
  days: number[]
  stake: number
  /** YYYY-MM-DD */
  start_date: string
  archived_at: string | null
  created_at: string
}

export interface Checkin {
  id: number
  owner_id: string
  habit_id: number
  /** YYYY-MM-DD */
  checkin_date: string
  status: CheckinStatus
  /** True when the work was logged after the day had already become a breach. */
  late: boolean
  note: string | null
  created_at: string
}

export interface Strike {
  id: number
  owner_id: string
  habit_id: number
  /** YYYY-MM-DD */
  missed_date: string
  stake: number
  resolved: boolean
  resolution: StrikeResolution | null
  resolution_note: string | null
  resolved_at: string | null
  created_at: string
}

export interface CalendarLink {
  id: number
  owner_id: string
  habit_id: number
  google_event_id: string
  calendar_id: string
  created_at: string
}

export interface NewHabit {
  name: string
  emoji: string
  color: HabitColor
  days: number[]
  stake: number
}
