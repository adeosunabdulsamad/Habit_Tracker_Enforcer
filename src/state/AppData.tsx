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
import type { Checkin, Habit, NewHabit, Profile, Strike } from '../lib/types'

type Status = 'booting' | 'signed-out' | 'signed-in'

interface AppContextValue {
  status: Status
  bootError: string | null
  user: AppUser | null
  profile: Profile | null
  habits: Habit[]
  checkins: Checkin[]
  strikes: Strike[]
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<void>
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
}

const AppContext = createContext<AppContextValue | undefined>(undefined)

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('booting')
  const [bootError, setBootError] = useState<string | null>(null)
  const [user, setUser] = useState<AppUser | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [habits, setHabits] = useState<Habit[]>([])
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [strikes, setStrikes] = useState<Strike[]>([])
  const userRef = useRef<AppUser | null>(null)

  const load = useCallback(async (activeUser: AppUser, fallbackName?: string) => {
    const initialName =
      fallbackName || activeUser.name || activeUser.email?.split('@')[0] || 'Operator'
    const nextProfile = await api.ensureProfile(activeUser.id, initialName.trim() || 'Operator')
    let snapshot = await api.fetchAll(activeUser.id)
    if (await api.reconcile(snapshot)) snapshot = await api.fetchAll(activeUser.id)
    setProfile(nextProfile)
    setHabits(snapshot.habits)
    setCheckins(snapshot.checkins)
    setStrikes(snapshot.strikes)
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
      setUser(null)
      setProfile(null)
      setHabits([])
      setCheckins([])
      setStrikes([])
      setStatus('signed-out')
    }
  }, [])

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
      await api.createHabit(input)
      await refresh()
    },
    [refresh, requireUser],
  )

  const editHabit = useCallback(
    async (id: number, input: NewHabit) => {
      requireUser()
      await api.updateHabit(id, input)
      await refresh()
    },
    [refresh, requireUser],
  )

  const archiveHabit = useCallback(
    async (id: number, archived: boolean) => {
      requireUser()
      await api.setHabitArchived(id, archived)
      await refresh()
    },
    [refresh, requireUser],
  )

  const removeHabit = useCallback(
    async (id: number) => {
      requireUser()
      await api.deleteHabit(id)
      await refresh()
    },
    [refresh, requireUser],
  )

  const clearAllData = useCallback(async () => {
    const activeUser = requireUser()
    await api.deleteAllHabits(activeUser.id)
    await refresh()
  }, [refresh, requireUser])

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

  const value = useMemo<AppContextValue>(
    () => ({
      status,
      bootError,
      user,
      profile,
      habits,
      checkins,
      strikes,
      signIn,
      signUp,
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
    }),
    [
      status,
      bootError,
      user,
      profile,
      habits,
      checkins,
      strikes,
      signIn,
      signUp,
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
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppDataProvider')
  return context
}
