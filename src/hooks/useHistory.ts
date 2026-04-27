import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { differenceInCalendarDays, parseISO } from "date-fns"
import { supabase } from "@/lib/supabase"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import { formatWeekRange, getCheckinWindow, getCurrentWeekStart, getWeekStart } from "@/lib/dates"
import type { Completion, CompletionStatus, Priority } from "@/types/database"

export const HISTORY_QUERY_KEY = ["history-priorities"] as const

export type HistoryWeekState =
  | "complete"
  | "submitted_only"
  | "no_submission"
  | "in_progress"

export interface WeekHistoryItem {
  weekStart: string
  weekRange: string
  state: HistoryWeekState
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
  completionStats: { done: number; partial: number; notDone: number }
}

export interface HistoryStats {
  /** Distinct `week_start` values with at least one priority (all time). */
  weeksTracked: number
  /** % of calendar weeks (join Monday → current Monday, inclusive) with ≥1 priority. */
  submissionRatePct: number
  /** Weighted completion: (done + 0.5×partial) / total priority rows ever. */
  completionRatePct: number
  /** After skipping leading incomplete weeks, count consecutive weeks with 3 priorities + 3 completions after check-in closes. */
  currentStreakWeeks: number
}

export interface UseHistoryResult {
  timezone: string | null
  currentWeekStart: string | null
  /** Past weeks only (`week_start` < current Monday); newest first. */
  pastWeeks: WeekHistoryItem[]
  /** Current week if any priority rows exist for it (else null — page may merge `useCurrentWeek`). */
  currentWeekFromQuery: WeekHistoryItem | null
  stats: HistoryStats | null
  loading: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

type PriorityRow = Priority & { completions: Completion[] | Completion | null }

export function weightStatus(s: CompletionStatus): number {
  if (s === "done") return 1
  if (s === "partial") return 0.5
  return 0
}

function countIsoWeeksInclusive(fromMonday: string, toMonday: string): number {
  const a = parseISO(`${fromMonday}T12:00:00Z`)
  const b = parseISO(`${toMonday}T12:00:00Z`)
  if (differenceInCalendarDays(b, a) < 0) return 0
  return Math.floor(differenceInCalendarDays(b, a) / 7) + 1
}

function firstCompletion(row: PriorityRow): Completion | null {
  const c = row.completions
  if (!c) return null
  if (Array.isArray(c)) return (c[0] as Completion | undefined) ?? null
  return c as Completion
}

function deriveWeekState(args: {
  weekStart: string
  currentWeekStart: string
  timezone: string
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
  now: Date
}): HistoryWeekState {
  const { weekStart, currentWeekStart, timezone, priorities, completionsByPriorityId, now } =
    args

  if (weekStart === currentWeekStart) return "in_progress"

  if (priorities.length === 0) return "no_submission"

  const { close: checkinClose } = getCheckinWindow(weekStart, timezone)
  const checkinEnded = now > checkinClose

  const nPri = priorities.length
  const nComp = priorities.filter((p) => completionsByPriorityId[p.id]).length

  if (checkinEnded && nPri === 3 && nComp === 3) return "complete"
  return "submitted_only"
}

export function buildCompletionStats(
  priorities: Priority[],
  completionsByPriorityId: Record<string, Completion>,
): { done: number; partial: number; notDone: number } {
  let done = 0
  let partial = 0
  let notDone = 0
  for (const p of priorities) {
    const c = completionsByPriorityId[p.id]
    if (!c) continue
    if (c.status === "done") done++
    else if (c.status === "partial") partial++
    else notDone++
  }
  return { done, partial, notDone }
}

function isStreakWeek(item: WeekHistoryItem, timezone: string, now: Date): boolean {
  if (item.priorities.length !== 3) return false
  const nComp = item.priorities.filter((p) => item.completionsByPriorityId[p.id]).length
  if (nComp !== 3) return false
  const { close } = getCheckinWindow(item.weekStart, timezone)
  return now > close
}

/**
 * Streak counts consecutive qualifying weeks starting from the most recent,
 * after skipping leading weeks that are not yet streak-eligible (e.g. the
 * current week still in check-in).
 */
function computeCurrentStreak(
  chainNewestFirst: WeekHistoryItem[],
  timezone: string,
  now: Date,
): number {
  let i = 0
  while (i < chainNewestFirst.length && !isStreakWeek(chainNewestFirst[i]!, timezone, now)) {
    i++
  }
  let streak = 0
  for (; i < chainNewestFirst.length; i++) {
    const w = chainNewestFirst[i]!
    if (!isStreakWeek(w, timezone, now)) break
    streak++
  }
  return streak
}

/**
 * Loads every priority row (with nested completions) for the signed-in user.
 * Client-side: week buckets, stats, filters, pagination on the page.
 */
export function useHistory(): UseHistoryResult {
  const { profile, loading: profileLoading } = useProfile()
  const companyQuery = useCompany()
  const company = companyQuery.data ?? null
  const timezone = company?.timezone ?? null

  const currentWeekStart = useMemo(
    () => (timezone ? getCurrentWeekStart(timezone) : null),
    [timezone],
  )

  const joinMonday = useMemo(() => {
    if (!profile?.created_at || !timezone) return null
    return getWeekStart(new Date(profile.created_at), timezone)
  }, [profile?.created_at, timezone])

  const enabled = !!profile?.id && !!timezone && !!currentWeekStart

  const query = useQuery<PriorityRow[], Error>({
    queryKey: [...HISTORY_QUERY_KEY, profile?.id ?? null],
    enabled: enabled && !!profile,
    queryFn: async () => {
      if (!profile) return []
      const { data, error } = await supabase
        .from("priorities")
        .select(
          "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
        )
        .eq("user_id", profile.id)
        .order("week_start", { ascending: false })
        .order("slot", { ascending: true })
      if (error) throw error
      return (data ?? []) as PriorityRow[]
    },
  })

  const { pastWeeks, currentWeekFromQuery, stats } = useMemo(() => {
    if (!timezone || !currentWeekStart || !profile || !joinMonday) {
      return {
        pastWeeks: [] as WeekHistoryItem[],
        currentWeekFromQuery: null as WeekHistoryItem | null,
        stats: null as HistoryStats | null,
      }
    }

    const now = new Date()
    const rows = query.data ?? []

    const byWeek = new Map<string, Priority[]>()
    const completionMap = new Map<string, Record<string, Completion>>()

    for (const row of rows) {
      const ws = row.week_start
      if (!byWeek.has(ws)) {
        byWeek.set(ws, [])
        completionMap.set(ws, {})
      }
      const list = byWeek.get(ws)!
      list.push({
        id: row.id,
        user_id: row.user_id,
        company_id: row.company_id,
        week_start: row.week_start,
        slot: row.slot,
        title: row.title,
        description: row.description,
        created_at: row.created_at,
      })
      const bucket = completionMap.get(ws)!
      const comp = firstCompletion(row)
      if (comp) bucket[comp.priority_id] = comp
    }

    const distinctWeeks = [...byWeek.keys()].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))

    const pastWeeks: WeekHistoryItem[] = []
    let currentWeekFromQuery: WeekHistoryItem | null = null

    for (const ws of distinctWeeks) {
      if (ws > currentWeekStart) continue
      const priorities = (byWeek.get(ws) ?? []).slice().sort((a, b) => a.slot - b.slot)
      const completionsByPriorityId = { ...(completionMap.get(ws) ?? {}) }
      const completionStats = buildCompletionStats(priorities, completionsByPriorityId)
      const state = deriveWeekState({
        weekStart: ws,
        currentWeekStart,
        timezone,
        priorities,
        completionsByPriorityId,
        now,
      })
      const item: WeekHistoryItem = {
        weekStart: ws,
        weekRange: formatWeekRange(ws, timezone),
        state,
        priorities,
        completionsByPriorityId,
        completionStats,
      }
      if (ws === currentWeekStart) {
        currentWeekFromQuery = item
      } else if (ws < currentWeekStart) {
        pastWeeks.push(item)
      }
    }

    const weeksTracked = distinctWeeks.filter((ws) => (byWeek.get(ws)?.length ?? 0) > 0).length

    const denominatorWeeks = countIsoWeeksInclusive(joinMonday, currentWeekStart)
    const weeksWithSubmissionInWindow = distinctWeeks.filter(
      (ws) =>
        ws >= joinMonday &&
        ws <= currentWeekStart &&
        (byWeek.get(ws)?.length ?? 0) > 0,
    ).length
    const submissionRatePct =
      denominatorWeeks > 0
        ? Math.round((weeksWithSubmissionInWindow / denominatorWeeks) * 100)
        : 0

    const totalPriorities = rows.length
    let weighted = 0
    for (const row of rows) {
      const comp = firstCompletion(row)
      if (comp) weighted += weightStatus(comp.status)
    }
    const completionRatePct =
      totalPriorities > 0 ? Math.round((weighted / totalPriorities) * 100) : 0

    const chain: WeekHistoryItem[] = []
    if (currentWeekFromQuery) chain.push(currentWeekFromQuery)
    chain.push(...pastWeeks)
    const currentStreakWeeks = computeCurrentStreak(chain, timezone, now)

    return {
      pastWeeks,
      currentWeekFromQuery,
      stats: {
        weeksTracked,
        submissionRatePct,
        completionRatePct,
        currentStreakWeeks,
      },
    }
  }, [query.data, timezone, currentWeekStart, profile, joinMonday])

  return {
    timezone,
    currentWeekStart,
    pastWeeks,
    currentWeekFromQuery,
    stats,
    loading: profileLoading || companyQuery.isLoading || (enabled && query.isLoading),
    error: query.error ?? null,
    refetch: query.refetch,
  }
}
