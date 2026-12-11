import { addDays, differenceInCalendarDays, isSameMonth, startOfDay, subDays } from 'date-fns'
import { dayKey } from './date'
import type { CheckIn } from './types'

export function groupByDay(checkins: CheckIn[]): Map<string, CheckIn[]> {
  const map = new Map<string, CheckIn[]>()
  for (const c of checkins) {
    const key = dayKey(new Date(c.checkedAt))
    const list = map.get(key)
    if (list) list.push(c)
    else map.set(key, [c])
  }
  return map
}

export function countInMonth(checkins: CheckIn[], monthAnchor: Date): number {
  return checkins.filter((c) => isSameMonth(new Date(c.checkedAt), monthAnchor)).length
}

export interface StreakStats {
  current: number
  longest: number
}

export function computeStreaks(byDay: Map<string, CheckIn[]>): StreakStats {
  const activeDays = new Set(byDay.keys())
  if (activeDays.size === 0) return { current: 0, longest: 0 }

  // current streak: walk backwards from today (or yesterday if today has no check-in yet)
  let current = 0
  let cursor = startOfDay(new Date())
  if (!activeDays.has(dayKey(cursor))) {
    cursor = subDays(cursor, 1)
  }
  while (activeDays.has(dayKey(cursor))) {
    current += 1
    cursor = subDays(cursor, 1)
  }

  // longest streak: scan all days chronologically
  const sortedKeys = [...activeDays].sort()
  let longest = 0
  let run = 0
  let prevDate: Date | null = null
  for (const key of sortedKeys) {
    const date = new Date(`${key}T00:00:00`)
    if (prevDate && dayKey(addDays(prevDate, 1)) === key) {
      run += 1
    } else {
      run = 1
    }
    longest = Math.max(longest, run)
    prevDate = date
  }

  return { current, longest }
}

export interface DayCount {
  date: Date
  count: number
}

export function lastNDaysCounts(byDay: Map<string, CheckIn[]>, n: number): DayCount[] {
  const today = startOfDay(new Date())
  const result: DayCount[] = []
  for (let i = n - 1; i >= 0; i--) {
    const date = subDays(today, i)
    result.push({ date, count: byDay.get(dayKey(date))?.length ?? 0 })
  }
  return result
}

/** Calendar days elapsed since the first ever check-in, inclusive of today — assumes continuous use rather than counting only active days. */
export function daysSinceFirst(checkins: CheckIn[]): { days: number; firstDate: Date | null } {
  if (checkins.length === 0) return { days: 0, firstDate: null }
  const firstMs = Math.min(...checkins.map((c) => new Date(c.checkedAt).getTime()))
  const firstDate = startOfDay(new Date(firstMs))
  const days = differenceInCalendarDays(startOfDay(new Date()), firstDate) + 1
  return { days, firstDate }
}

/** Days since the most recent check-in (0 if it was today, or if the latest is future-dated); null if there are no check-ins at all. */
export function daysSinceLastCheckIn(checkins: CheckIn[], today: Date = new Date()): number | null {
  if (checkins.length === 0) return null
  const lastMs = Math.max(...checkins.map((c) => new Date(c.checkedAt).getTime()))
  const lastDay = startOfDay(new Date(lastMs))
  return Math.max(0, differenceInCalendarDays(startOfDay(today), lastDay))
}

export interface MonthStats {
  key: string // yyyy-MM
  label: string // yyyy年M月
  count: number
  activeDays: number
  /** Days the averages are taken over: the whole month, or only the days elapsed so far for the current month. */
  daysCounted: number
  inProgress: boolean
  /** count ÷ daysCounted - comparable between months of different lengths and with an unfinished month. */
  dailyAvg: number
  /** count ÷ activeDays: how many times per day, on days with any check-in. */
  perActiveDay: number
  activeRatio: number
  longestStreak: number
  bestDay: { key: string; count: number } | null
}

/** One entry per calendar month from the first check-in's month through the current one, oldest first. */
export function monthStatsList(
  byDay: Map<string, CheckIn[]>,
  firstDate: Date | null,
  today: Date = new Date(),
): MonthStats[] {
  if (!firstDate) return []
  const todayStart = startOfDay(today)
  const result: MonthStats[] = []
  for (
    let monthStart = new Date(firstDate.getFullYear(), firstDate.getMonth(), 1);
    monthStart <= todayStart;
    monthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1)
  ) {
    const daysInMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate()
    const inProgress = isSameMonth(monthStart, todayStart)
    const daysCounted = inProgress ? todayStart.getDate() : daysInMonth

    let count = 0
    let activeDays = 0
    let run = 0
    let longestStreak = 0
    let bestDay: MonthStats['bestDay'] = null
    for (let d = 1; d <= daysCounted; d++) {
      const key = dayKey(new Date(monthStart.getFullYear(), monthStart.getMonth(), d))
      const n = byDay.get(key)?.length ?? 0
      count += n
      if (n > 0) {
        activeDays += 1
        run += 1
        longestStreak = Math.max(longestStreak, run)
        if (!bestDay || n > bestDay.count) bestDay = { key, count: n }
      } else {
        run = 0
      }
    }

    result.push({
      key: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}`,
      label: `${monthStart.getFullYear()}年${monthStart.getMonth() + 1}月`,
      count,
      activeDays,
      daysCounted,
      inProgress,
      dailyAvg: daysCounted > 0 ? count / daysCounted : 0,
      perActiveDay: activeDays > 0 ? count / activeDays : 0,
      activeRatio: daysCounted > 0 ? activeDays / daysCounted : 0,
      longestStreak,
      bestDay,
    })
  }
  return result
}
