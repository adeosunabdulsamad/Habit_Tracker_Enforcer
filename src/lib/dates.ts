/** Local-date helpers. All persisted dates are YYYY-MM-DD, never UTC instants. */

export function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function todayKey(): string {
  return toDateKey(new Date())
}

export function addDaysKey(key: string, days: number): string {
  const date = parseDateKey(key)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export function dayOfWeek(key: string): number {
  return parseDateKey(key).getDay()
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000)
}

export function maxKey(a: string, b: string): string {
  return a > b ? a : b
}

export function minKey(a: string, b: string): string {
  return a < b ? a : b
}

export function formatShort(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function formatLong(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function formatWeekday(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, { weekday: 'short' })
}

export function relativeDay(key: string, today = todayKey()): string {
  const diff = daysBetween(key, today)
  if (diff === 0) return 'today'
  if (diff === 1) return 'yesterday'
  if (diff > 1) return `${diff} days ago`
  if (diff === -1) return 'tomorrow'
  return `in ${Math.abs(diff)} days`
}

export const WEEKDAYS = [
  { value: 1, short: 'M', label: 'Monday' },
  { value: 2, short: 'T', label: 'Tuesday' },
  { value: 3, short: 'W', label: 'Wednesday' },
  { value: 4, short: 'T', label: 'Thursday' },
  { value: 5, short: 'F', label: 'Friday' },
  { value: 6, short: 'S', label: 'Saturday' },
  { value: 0, short: 'S', label: 'Sunday' },
]

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
export const WEEKDAYS_ONLY = [1, 2, 3, 4, 5]

export function scheduleLabel(days: number[]): string {
  const unique = [...new Set(days)].sort((a, b) => a - b)
  if (unique.length === 7) return 'Every day'
  if (unique.length === 5 && WEEKDAYS_ONLY.every((day) => unique.includes(day))) return 'Weekdays'
  if (unique.length === 2 && unique.includes(0) && unique.includes(6)) return 'Weekends'
  return unique.map((day) => WEEKDAYS.find((entry) => entry.value === day)?.short ?? '').join(' · ')
}
