import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import * as api from '../lib/api'
import { backend, errorMessage, type AppUser } from '../lib/backend'
import { todayKey } from '../lib/dates'
import * as googleCalendar from '../lib/googleCalendar'
import type { CalendarLink, Checkin, Habit, NewHabit, Profile, Strike } from '../lib/types'

type Status = 'booting' | 'signed-out' | 'signed-in'

export type GoogleCalendarUiStatus = 'disconnected' | 'connecting' | 'connected' | 'expired'

export type GoogleCalendarErrorKind =
  | 'expired'
  | 'not_connected'
  | 'auth'
  | 'api'
  | 'config'
  | 'revoke'
  | 'unknown'

export interface GoogleCalendarErrorInfo {
  message: string
  kind: GoogleCalendarErrorKind
  retryable: boolean
}

export interface GoogleSyncSummary {
  /** ISO instant of the sync attempt. */
  at: string
  ok: boolean
  message: string
  created: number
  updated: number
  removed: number
  failed: number
}

export interface GoogleCalendarUiState {
  status: GoogleCalendarUiStatus
  configured: boolean
  busy: boolean
  linkedCount: number
  lastSync: GoogleSyncSummary | null
  error: GoogleCalendarErrorInfo | null
}

interface PendingEventDelete {
  calendarId: string
  eventId: string
  habitName?: string
}

interface SyncCounts {
  created: number
  updated: number
  removed: number
  failed: number
}

interface AppContextValue {
  status: Status
  bootError: string | null
  user: AppUser | null
  profile: Profile | null
  habits: Habit[]
  checkins: Checkin[]
  strikes: Strike[]
  google: GoogleCalendarUiState
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<void>
  requestPasswordReset(email: string): Promise<void>
  resetPassword(token: string, newPassword: string): Promise<void>
  changePassword(currentPassword: string, newPassword: string): Promise<void>
  enterDemo(): Promise<void>
  signOut(): Promise<void>
  refresh(): Promise<void>
  saveProfile(patch: Partial<Pick<Profile, 'display_name' | 'enforcement_level'>>): Promise<void>
  addHabit(input: NewHabit): Promise<void>
  editHabit(id: number, input: NewHabit): Promise<void>
  archiveHabit(id: number, archived: boolean): Promise<void>
  removeHabit(id: number): Promise<void>
  clearAllData(): Promise<void>
  markDone(habitId: number, date?: string): Promise<void>
  skipHabit(habitId: number, date: string, note: string): Promise<void>
  undoCheckin(habitId: number, date: string): Promise<void>
  servePenance(strike: Strike, penance: string, note: string): Promise<void>
  logLate(strike: Strike): Promise<void>
  connectGoogleCalendar(): Promise<void>
  disconnectGoogleCalendar(options?: { removeEvents?: boolean }): Promise<void>
  syncAllGoogleCalendar(): Promise<void>
  retryGoogleCalendar(): Promise<void>
  dismissGoogleError(): void
}

const AppContext = createContext<AppContextValue | undefined>(undefined)

function googleErrorInfo(caught: unknown): GoogleCalendarErrorInfo {
  if (caught instanceof googleCalendar.GoogleCalendarAuthError) {
    switch (caught.code) {
      case 'expired':
        return { kind: 'expired', retryable: true, message: caught.message }
      case 'not_connected':
        return { kind: 'not_connected', retryable: true, message: caught.message }
      case 'not_configured':
        return { kind: 'config', retryable: false, message: caught.message }
      default:
        return { kind: 'auth', retryable: true, message: caught.message }
    }
  }
  if (caught instanceof googleCalendar.GoogleCalendarApiError) {
    if (caught.status === 401) {
      return {
        kind: 'expired',
        retryable: true,
        message: 'Google Calendar session expired. Reconnect to continue syncing.',
      }
    }
    return { kind: 'api', retryable: true, message: caught.message }
  }
  return { kind: 'unknown', retryable: true, message: errorMessage(caught) }
}

function isGoogleSessionError(caught: unknown): boolean {
  return (
    caught instanceof googleCalendar.GoogleCalendarAuthError ||
    (caught instanceof googleCalendar.GoogleCalendarApiError && caught.status === 401)
  )
}

function expiredGoogleError(
  message = 'Google Calendar session expired. Reconnect to continue syncing.',
): googleCalendar.GoogleCalendarAuthError {
  return new googleCalendar.GoogleCalendarAuthError('expired', message)
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function summarizeSync(
  counts: SyncCounts,
  errors: string[],
): string {
  const parts: string[] = []
  if (counts.created > 0) parts.push(`${counts.created} created`)
  if (counts.updated > 0) parts.push(`${counts.updated} updated`)
  if (counts.removed > 0) parts.push(`${counts.removed} removed`)

  if (counts.failed > 0) {
    const done = parts.length > 0 ? ` (${parts.join(', ')} succeeded)` : ''
    const detail = errors[0] ? ` ${errors[0]}` : ''
    return `${pluralize(counts.failed, 'Google Calendar operation')} failed${done}.${detail}`
  }
  return parts.length > 0 ? `Synced: ${parts.join(', ')}.` : 'Everything is already in sync.'
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('booting')
  const [bootError, setBootError] = useState<string | null>(null)
  const [user, setUser] = useState<AppUser | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [habits, setHabits] = useState<Habit[]>([])
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [strikes, setStrikes] = useState<Strike[]>([])
  const [calendarLinks, setCalendarLinks] = useState<CalendarLink[]>([])

  const [googleStatus, setGoogleStatus] = useState<GoogleCalendarUiStatus>(() =>
    googleCalendar.googleCalendarConnectionStatus(),
  )
  const [googleLastSync, setGoogleLastSync] = useState<GoogleSyncSummary | null>(null)
  const [googleError, setGoogleError] = useState<GoogleCalendarErrorInfo | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)

  const userRef = useRef<AppUser | null>(null)
  const googleBusyRef = useRef(false)
  const googleConnectingRef = useRef(false)
  const pendingEventDeletesRef = useRef<PendingEventDelete[]>([])
  const snapshotRef = useRef<api.Snapshot>({
    habits: [],
    checkins: [],
    strikes: [],
    calendarLinks: [],
  })

  const load = useCallback(async (activeUser: AppUser, fallbackName?: string) => {
    const initialName =
      fallbackName || activeUser.name || activeUser.email?.split('@')[0] || 'Operator'
    const nextProfile = await api.ensureProfile(activeUser.id, initialName.trim() || 'Operator')
    let snapshot = await api.fetchAll(activeUser.id)
    if (await api.reconcile(snapshot)) snapshot = await api.fetchAll(activeUser.id)
    snapshotRef.current = snapshot
    setProfile(nextProfile)
    setHabits(snapshot.habits)
    setCheckins(snapshot.checkins)
    setStrikes(snapshot.strikes)
    setCalendarLinks(snapshot.calendarLinks)
  }, [])

  const requireUser = useCallback((): AppUser => {
    if (!userRef.current) throw new Error('You are signed out.')
    return userRef.current
  }, [])

  const refresh = useCallback(async () => {
    const activeUser = userRef.current
    if (activeUser) await load(activeUser)
  }, [load])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await backend().auth.getSession()
        const sessionUser = data?.session?.user as AppUser | undefined
        if (cancelled) return
        if (sessionUser) {
          userRef.current = sessionUser
          setUser(sessionUser)
          await load(sessionUser)
          if (!cancelled) setStatus('signed-in')
        } else {
          setStatus('signed-out')
        }
      } catch (error) {
        if (cancelled) return
        setBootError(errorMessage(error))
        setStatus('signed-out')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [load])

  const adoptSession = useCallback(async (): Promise<AppUser> => {
    const { data } = await backend().auth.getSession()
    const sessionUser = data?.session?.user as AppUser | undefined
    if (!sessionUser) throw new Error('Could not establish a session. Please try again.')
    userRef.current = sessionUser
    setUser(sessionUser)
    await load(sessionUser)
    setBootError(null)
    setStatus('signed-in')
    return sessionUser
  }, [load])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await backend().auth.signIn.email({ email: email.trim(), password })
      if (result.error) throw result.error
      await adoptSession()
    },
    [adoptSession],
  )

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await backend().auth.signUp.email({
        email: email.trim(),
        password,
        name: name.trim() || email.split('@')[0],
      })
      if (result.error) throw result.error
      await adoptSession()
    },
    [adoptSession],
  )

  const requestPasswordReset = useCallback(async (email: string) => {
    const result = await backend().auth.requestPasswordReset({
      email: email.trim(),
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (result.error) throw result.error
  }, [])

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    const result = await backend().auth.resetPassword({ token, newPassword })
    if (result.error) throw result.error
  }, [])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const result = await backend().auth.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      })
      if (result.error) throw result.error
    },
    [],
  )

  const enterDemo = useCallback(async () => {
    const credentials = api.demoCredentials()
    const result = await backend().auth.signUp.email(credentials)
    if (result.error) throw result.error
    const { data } = await backend().auth.getSession()
    const sessionUser = data?.session?.user as AppUser | undefined
    if (!sessionUser) throw new Error('Could not start the demo session. Please try again.')
    userRef.current = sessionUser
    setUser(sessionUser)
    await api.ensureProfile(sessionUser.id, credentials.name)
    await api.seedDemoData(sessionUser.id)
    await load(sessionUser, credentials.name)
    setBootError(null)
    setStatus('signed-in')
  }, [load])

  const signOut = useCallback(async () => {
    try {
      await backend().auth.signOut()
    } finally {
      userRef.current = null
      googleCalendar.clearGoogleCalendarSession()
      googleBusyRef.current = false
      googleConnectingRef.current = false
      pendingEventDeletesRef.current = []
      snapshotRef.current = { habits: [], checkins: [], strikes: [], calendarLinks: [] }
      setUser(null)
      setProfile(null)
      setHabits([])
      setCheckins([])
      setStrikes([])
      setCalendarLinks([])
      setGoogleStatus('disconnected')
      setGoogleBusy(false)
      setGoogleLastSync(null)
      setGoogleError(null)
      setStatus('signed-out')
    }
  }, [])

  const recordGoogleSync = useCallback((summary: Omit<GoogleSyncSummary, 'at'>) => {
    setGoogleLastSync({ ...summary, at: new Date().toISOString() })
  }, [])

  const applyGoogleFailure = useCallback(
    (caught: unknown, options: { recordLastSync?: boolean } = {}) => {
      const info = googleErrorInfo(caught)
      setGoogleStatus(googleCalendar.googleCalendarConnectionStatus())
      setGoogleError(info)
      if (options.recordLastSync !== false) {
        setGoogleLastSync({
          at: new Date().toISOString(),
          ok: false,
          message: info.message,
          created: 0,
          updated: 0,
          removed: 0,
          failed: 1,
        })
      }
    },
    [],
  )

  const syncHabitRecord = useCallback(
    async (habit: Habit, link: CalendarLink | undefined, timeZone: string) => {
      const result = await googleCalendar.syncHabitGoogleEvent(habit, link, timeZone)
      await api.saveCalendarLink(
        habit.id,
        result.eventId,
        link?.calendar_id ?? googleCalendar.DEFAULT_GOOGLE_CALENDAR_ID,
      )
      return result
    },
    [],
  )

  const syncHabitSafely = useCallback(
    async (habit: Habit): Promise<void> => {
      const connection = googleCalendar.googleCalendarConnectionStatus()
      if (connection === 'disconnected') return
      if (connection === 'expired') {
        applyGoogleFailure(expiredGoogleError())
        return
      }

      try {
        const activeUser = requireUser()
        const links = await api.fetchCalendarLinks(activeUser.id)
        const link = links.find((item) => item.habit_id === habit.id)
        const result = await syncHabitRecord(habit, link, googleCalendar.localTimeZone())
        await refresh()
        recordGoogleSync({
          ok: true,
          created: result.action === 'created' ? 1 : 0,
          updated: result.action === 'updated' ? 1 : 0,
          removed: 0,
          failed: 0,
          message: `${result.action === 'created' ? 'Created' : 'Updated'} event for ${habit.name}.`,
        })
      } catch (caught) {
        applyGoogleFailure(caught)
      }
    },
    [applyGoogleFailure, recordGoogleSync, refresh, requireUser, syncHabitRecord],
  )

  const removeLinkedEventSafely = useCallback(
    async (link: CalendarLink, habitName: string): Promise<void> => {
      const connection = googleCalendar.googleCalendarConnectionStatus()
      if (connection === 'disconnected') return
      if (connection === 'expired') {
        applyGoogleFailure(
          expiredGoogleError('Google Calendar session expired. Reconnect to continue syncing.'),
        )
        return
      }

      try {
        await googleCalendar.deleteGoogleEvent(link.calendar_id, link.google_event_id)
        await api.deleteCalendarLink(link.habit_id)
        await refresh()
        recordGoogleSync({
          ok: true,
          created: 0,
          updated: 0,
          removed: 1,
          failed: 0,
          message: `Removed event for ${habitName}.`,
        })
      } catch (caught) {
        applyGoogleFailure(caught)
      }
    },
    [applyGoogleFailure, recordGoogleSync, refresh],
  )

  const flushPendingEventDeletes = useCallback(async (): Promise<void> => {
    const queue = pendingEventDeletesRef.current
    if (queue.length === 0) return

    const connection = googleCalendar.googleCalendarConnectionStatus()
    if (connection === 'disconnected') return
    if (connection === 'expired') {
      applyGoogleFailure(
        expiredGoogleError('Google Calendar session expired. Reconnect to finish removing events.'),
      )
      return
    }

    let removed = 0
    try {
      while (queue.length > 0) {
        const item = queue[0]
        await googleCalendar.deleteGoogleEvent(item.calendarId, item.eventId)
        queue.shift()
        removed += 1
      }
    } catch (caught) {
      applyGoogleFailure(caught)
      return
    }

    if (removed > 0) {
      recordGoogleSync({
        ok: true,
        created: 0,
        updated: 0,
        removed,
        failed: 0,
        message: `Removed ${pluralize(removed, 'calendar event')}.`,
      })
    }
  }, [applyGoogleFailure, recordGoogleSync])

  const runSyncAll = useCallback(async (): Promise<void> => {
    if (googleBusyRef.current) return
    googleBusyRef.current = true
    setGoogleBusy(true)
    const counts: SyncCounts = { created: 0, updated: 0, removed: 0, failed: 0 }
    const errors: string[] = []

    try {
      const activeUser = requireUser()
      const connection = googleCalendar.googleCalendarConnectionStatus()
      if (connection === 'disconnected') {
        throw new googleCalendar.GoogleCalendarAuthError(
          'not_connected',
          'Connect Google Calendar before syncing events.',
        )
      }
      if (connection === 'expired') throw expiredGoogleError()

      const snapshot = await api.fetchAll(activeUser.id)

      // 1. Finish event deletions that could not run when a habit was deleted.
      const pending = pendingEventDeletesRef.current
      let pendingIndex = 0
      while (pendingIndex < pending.length) {
        const item = pending[pendingIndex]
        try {
          await googleCalendar.deleteGoogleEvent(item.calendarId, item.eventId)
          pending.splice(pendingIndex, 1)
          counts.removed += 1
        } catch (caught) {
          if (isGoogleSessionError(caught)) throw caught
          counts.failed += 1
          const label = item.habitName ? ` (${item.habitName})` : ''
          errors.push(
            caught instanceof Error
              ? `${caught.message}${label}`
              : `Could not delete a calendar event${label}.`,
          )
          pendingIndex += 1
        }
      }

      // 2. Remove events whose habit was archived or no longer exists.
      const activeHabits = snapshot.habits.filter((habit) => !habit.archived_at)
      const activeIds = new Set(activeHabits.map((habit) => habit.id))
      const habitNames = new Map(snapshot.habits.map((habit) => [habit.id, habit.name]))
      const activeLinks = new Map<number, CalendarLink>()

      for (const link of snapshot.calendarLinks) {
        if (activeIds.has(link.habit_id)) {
          activeLinks.set(link.habit_id, link)
          continue
        }
        try {
          await googleCalendar.deleteGoogleEvent(link.calendar_id, link.google_event_id)
          await api.deleteCalendarLink(link.habit_id)
          counts.removed += 1
        } catch (caught) {
          if (isGoogleSessionError(caught)) throw caught
          counts.failed += 1
          const name = habitNames.get(link.habit_id) ?? 'archived commitment'
          errors.push(
            caught instanceof Error
              ? `${name}: ${caught.message}`
              : `${name}: could not remove the calendar event.`,
          )
        }
      }

      // 3. Create missing events and update all existing active ones.
      const timeZone = googleCalendar.localTimeZone()
      for (const habit of activeHabits) {
        try {
          const result = await syncHabitRecord(habit, activeLinks.get(habit.id), timeZone)
          if (result.action === 'created') counts.created += 1
          else counts.updated += 1
        } catch (caught) {
          if (isGoogleSessionError(caught)) throw caught
          counts.failed += 1
          errors.push(
            caught instanceof Error
              ? `${habit.name}: ${caught.message}`
              : `${habit.name}: could not sync the calendar event.`,
          )
        }
      }

      await refresh()
      const message = summarizeSync(counts, errors)
      recordGoogleSync({ ...counts, ok: counts.failed === 0, message })
      if (counts.failed === 0) {
        setGoogleError(null)
      } else {
        setGoogleError({ kind: 'api', retryable: true, message })
      }
    } catch (caught) {
      applyGoogleFailure(caught)
      await refresh().catch(() => undefined)
    } finally {
      googleBusyRef.current = false
      setGoogleBusy(false)
    }
  }, [applyGoogleFailure, recordGoogleSync, refresh, requireUser, syncHabitRecord])

  const connectGoogleCalendar = useCallback(async (): Promise<void> => {
    if (googleConnectingRef.current) return
    if (!googleCalendar.isGoogleCalendarConfigured()) {
      applyGoogleFailure(
        new googleCalendar.GoogleCalendarAuthError(
          'not_configured',
          'Google Calendar is not configured. Set VITE_GOOGLE_CLIENT_ID and rebuild the app.',
        ),
        { recordLastSync: false },
      )
      return
    }

    googleConnectingRef.current = true
    setGoogleStatus('connecting')
    setGoogleError(null)
    try {
      await googleCalendar.connectGoogleCalendar()
      setGoogleStatus('connected')
      await runSyncAll()
    } catch (caught) {
      setGoogleStatus(googleCalendar.googleCalendarConnectionStatus())
      applyGoogleFailure(caught, { recordLastSync: false })
    } finally {
      googleConnectingRef.current = false
    }
  }, [applyGoogleFailure, runSyncAll])

  const syncAllGoogleCalendar = useCallback(async (): Promise<void> => {
    if (googleBusyRef.current || googleConnectingRef.current) return
    const connection = googleCalendar.googleCalendarConnectionStatus()
    if (connection === 'disconnected') {
      setGoogleError({
        kind: 'not_connected',
        retryable: true,
        message: 'Connect Google Calendar to sync your habits.',
      })
      return
    }
    if (connection === 'expired') {
      await connectGoogleCalendar()
      return
    }
    await runSyncAll()
  }, [connectGoogleCalendar, runSyncAll])

  const retryGoogleCalendar = useCallback(async (): Promise<void> => {
    if (googleBusyRef.current || googleConnectingRef.current) return
    const connection = googleCalendar.googleCalendarConnectionStatus()
    if (connection !== 'connected') {
      await connectGoogleCalendar()
      return
    }
    await runSyncAll()
  }, [connectGoogleCalendar, runSyncAll])

  const dismissGoogleError = useCallback(() => setGoogleError(null), [])

  const disconnectGoogleCalendar = useCallback(
    async (options: { removeEvents?: boolean } = {}): Promise<void> => {
      const removeEvents = options.removeEvents === true

      if (removeEvents) {
        const activeUser = requireUser()
        const connection = googleCalendar.googleCalendarConnectionStatus()
        if (connection === 'disconnected') {
          const error = new googleCalendar.GoogleCalendarAuthError(
            'not_connected',
            'Connect Google Calendar before removing its events.',
          )
          applyGoogleFailure(error, { recordLastSync: false })
          throw error
        }
        if (connection === 'expired') {
          const error = expiredGoogleError(
            'Google Calendar session expired. Reconnect before removing events.',
          )
          applyGoogleFailure(error, { recordLastSync: false })
          throw error
        }

        try {
          const pending = pendingEventDeletesRef.current
          while (pending.length > 0) {
            const item = pending[0]
            await googleCalendar.deleteGoogleEvent(item.calendarId, item.eventId)
            pending.shift()
          }

          const links = await api.fetchCalendarLinks(activeUser.id)
          for (const link of links) {
            await googleCalendar.deleteGoogleEvent(link.calendar_id, link.google_event_id)
            await api.deleteCalendarLink(link.habit_id)
          }

          await refresh()
        } catch (caught) {
          const info = googleErrorInfo(caught)
          setGoogleStatus(googleCalendar.googleCalendarConnectionStatus())
          if (
            info.kind === 'expired' ||
            info.kind === 'not_connected' ||
            info.kind === 'config'
          ) {
            setGoogleError(info)
          }
          await refresh().catch(() => undefined)
          throw caught
        }
      }

      let revokeFailure: unknown = null
      try {
        await googleCalendar.disconnectGoogleCalendar()
      } catch (caught) {
        revokeFailure = caught
      }

      setGoogleStatus('disconnected')
      setGoogleLastSync(null)
      setGoogleBusy(false)
      setGoogleError(
        revokeFailure
          ? {
              kind: 'revoke',
              retryable: false,
              message:
                revokeFailure instanceof Error
                  ? revokeFailure.message
                  : 'Google Calendar was disconnected, but Google could not confirm token revocation.',
            }
          : null,
      )
    },
    [applyGoogleFailure, refresh, requireUser],
  )

  const saveProfile = useCallback(
    async (patch: Partial<Pick<Profile, 'display_name' | 'enforcement_level'>>) => {
      const activeUser = requireUser()
      await api.updateProfile(activeUser.id, patch)
      await refresh()
    },
    [refresh, requireUser],
  )

  const addHabit = useCallback(
    async (input: NewHabit) => {
      requireUser()
      const created = await api.createHabit(input)
      await refresh()
      await syncHabitSafely(created)
    },
    [refresh, requireUser, syncHabitSafely],
  )

  const editHabit = useCallback(
    async (id: number, input: NewHabit) => {
      requireUser()
      const updated = await api.updateHabit(id, input)
      await refresh()
      if (!updated.archived_at) await syncHabitSafely(updated)
    },
    [refresh, requireUser, syncHabitSafely],
  )

  const archiveHabit = useCallback(
    async (id: number, archived: boolean) => {
      requireUser()
      await api.setHabitArchived(id, archived)
      await refresh()
      const habit = snapshotRef.current.habits.find((item) => item.id === id)
      if (!habit) return
      if (archived) {
        const link = snapshotRef.current.calendarLinks.find((item) => item.habit_id === id)
        if (link) await removeLinkedEventSafely(link, habit.name)
      } else {
        await syncHabitSafely(habit)
      }
    },
    [refresh, removeLinkedEventSafely, requireUser, syncHabitSafely],
  )

  const removeHabit = useCallback(
    async (id: number) => {
      requireUser()
      const link = snapshotRef.current.calendarLinks.find((item) => item.habit_id === id)
      const habit = snapshotRef.current.habits.find((item) => item.id === id)
      await api.deleteHabit(id)
      await refresh()
      if (!link) return
      pendingEventDeletesRef.current.push({
        calendarId: link.calendar_id,
        eventId: link.google_event_id,
        habitName: habit?.name,
      })
      await flushPendingEventDeletes()
    },
    [flushPendingEventDeletes, refresh, requireUser],
  )

  const clearAllData = useCallback(async () => {
    const activeUser = requireUser()
    const links = snapshotRef.current.calendarLinks.slice()
    await api.deleteAllHabits(activeUser.id)
    await refresh()
    if (links.length === 0) return
    pendingEventDeletesRef.current.push(
      ...links.map((link) => ({
        calendarId: link.calendar_id,
        eventId: link.google_event_id,
      })),
    )
    await flushPendingEventDeletes()
  }, [flushPendingEventDeletes, refresh, requireUser])

  const markDone = useCallback(
    async (habitId: number, date: string = todayKey()) => {
      requireUser()
      await api.upsertCheckin(habitId, date, 'done', null)
      await refresh()
    },
    [refresh, requireUser],
  )

  const skipHabit = useCallback(
    async (habitId: number, date: string, note: string) => {
      requireUser()
      if (!note.trim()) throw new Error('A skip needs a reason.')
      await api.upsertCheckin(habitId, date, 'skipped', note)
      await refresh()
    },
    [refresh, requireUser],
  )

  const undoCheckin = useCallback(
    async (habitId: number, date: string) => {
      requireUser()
      await api.deleteCheckin(habitId, date)
      await refresh()
    },
    [refresh, requireUser],
  )

  const servePenance = useCallback(
    async (strike: Strike, penance: string, note: string) => {
      requireUser()
      if (!note.trim()) throw new Error('Write one line about what you did.')
      await api.resolveStrike(strike, 'penance', `${penance} — ${note.trim()}`)
      await refresh()
    },
    [refresh, requireUser],
  )

  const logLate = useCallback(
    async (strike: Strike) => {
      requireUser()
      await api.resolveStrike(strike, 'late', 'Logged the next day.')
      await refresh()
    },
    [refresh, requireUser],
  )

  const google = useMemo<GoogleCalendarUiState>(
    () => ({
      status: googleStatus,
      configured: googleCalendar.isGoogleCalendarConfigured(),
      busy: googleBusy,
      linkedCount: calendarLinks.length,
      lastSync: googleLastSync,
      error: googleError,
    }),
    [calendarLinks.length, googleBusy, googleError, googleLastSync, googleStatus],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      status,
      bootError,
      user,
      profile,
      habits,
      checkins,
      strikes,
      google,
      signIn,
      signUp,
      requestPasswordReset,
      resetPassword,
      changePassword,
      enterDemo,
      signOut,
      refresh,
      saveProfile,
      addHabit,
      editHabit,
      archiveHabit,
      removeHabit,
      clearAllData,
      markDone,
      skipHabit,
      undoCheckin,
      servePenance,
      logLate,
      connectGoogleCalendar,
      disconnectGoogleCalendar,
      syncAllGoogleCalendar,
      retryGoogleCalendar,
      dismissGoogleError,
    }),
    [
      status,
      bootError,
      user,
      profile,
      habits,
      checkins,
      strikes,
      google,
      signIn,
      signUp,
      requestPasswordReset,
      resetPassword,
      changePassword,
      enterDemo,
      signOut,
      refresh,
      saveProfile,
      addHabit,
      editHabit,
      archiveHabit,
      removeHabit,
      clearAllData,
      markDone,
      skipHabit,
      undoCheckin,
      servePenance,
      logLate,
      connectGoogleCalendar,
      disconnectGoogleCalendar,
      syncAllGoogleCalendar,
      retryGoogleCalendar,
      dismissGoogleError,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppDataProvider')
  return context
}
