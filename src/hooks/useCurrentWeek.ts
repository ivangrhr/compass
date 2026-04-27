import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { supabase } from "@/lib/supabase"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import {
  getCheckinWindow,
  getCurrentWeekStart,
  getSubmissionWindow,
  getWeekState,
  type WeekState,
} from "@/lib/dates"
import type { Completion, Priority } from "@/types/database"

export const CURRENT_WEEK_QUERY_KEY = ["current-week"] as const

export interface CurrentWeekData {
  weekStart: string
  timezone: string
  weekState: WeekState
  priorities: Priority[]
  completions: Completion[]
  /** Sorted by slot 1→3, padded so callers can rely on a 3-element array. */
  prioritiesBySlot: (Priority | null)[]
  /** Keyed by priority_id so the page can render check-in status quickly. */
  completionsByPriorityId: Record<string, Completion>
  /** UTC instants for the current week's submission window (Mon-Wed local). */
  submissionWindow: { open: Date; close: Date }
  /** UTC instants for the current week's check-in window (Thu-Sun local). */
  checkinWindow: { open: Date; close: Date }
}

interface UseCurrentWeekResult {
  data: CurrentWeekData | null
  loading: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

/**
 * One-stop hook for the /this-week page. Computes the week_start in the
 * user's company timezone, fetches that week's priorities and the matching
 * completions, and derives the current state of the page (which of the 7
 * variants to render). All times are company-tz aware.
 *
 * The query is keyed on (userId, weekStart) so a date rollover during a
 * long session triggers a fresh fetch, not stale data.
 */
export function useCurrentWeek(): UseCurrentWeekResult {
  const { profile, loading: profileLoading } = useProfile()
  const companyQuery = useCompany()
  const company = companyQuery.data ?? null

  const timezone = company?.timezone ?? null
  const weekStart = useMemo(
    () => (timezone ? getCurrentWeekStart(timezone) : null),
    [timezone],
  )

  const enabled = !!profile?.id && !!weekStart

  const query = useQuery<
    { priorities: Priority[]; completions: Completion[] },
    Error
  >({
    queryKey: [
      ...CURRENT_WEEK_QUERY_KEY,
      profile?.id ?? null,
      weekStart,
    ],
    enabled,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!profile?.id || !weekStart) {
        return { priorities: [], completions: [] }
      }

      const { data: priorities, error: pErr } = await supabase
        .from("priorities")
        .select("id, user_id, company_id, week_start, slot, title, description, created_at")
        .eq("user_id", profile.id)
        .eq("week_start", weekStart)
        .order("slot", { ascending: true })

      if (pErr) throw pErr

      const priorityRows = (priorities ?? []) as Priority[]
      if (priorityRows.length === 0) {
        return { priorities: priorityRows, completions: [] }
      }

      const { data: completions, error: cErr } = await supabase
        .from("completions")
        .select("priority_id, status, reason, completed_at")
        .in(
          "priority_id",
          priorityRows.map((p) => p.id),
        )

      if (cErr) throw cErr

      return {
        priorities: priorityRows,
        completions: (completions ?? []) as Completion[],
      }
    },
  })

  const data = useMemo<CurrentWeekData | null>(() => {
    if (!profile || !timezone || !weekStart) return null
    const priorities = query.data?.priorities ?? []
    const completions = query.data?.completions ?? []

    const prioritiesBySlot: (Priority | null)[] = [null, null, null]
    for (const p of priorities) {
      // slot is 1/2/3 per CHECK constraint.
      prioritiesBySlot[p.slot - 1] = p
    }

    const completionsByPriorityId: Record<string, Completion> = {}
    for (const c of completions) {
      completionsByPriorityId[c.priority_id] = c
    }

    const weekState = getWeekState(
      weekStart,
      timezone,
      priorities.length > 0,
      completions.length > 0,
    )

    return {
      weekStart,
      timezone,
      weekState,
      priorities,
      completions,
      prioritiesBySlot,
      completionsByPriorityId,
      submissionWindow: getSubmissionWindow(weekStart, timezone),
      checkinWindow: getCheckinWindow(weekStart, timezone),
    }
  }, [profile, timezone, weekStart, query.data])

  return {
    data,
    loading:
      profileLoading || companyQuery.isLoading || (enabled && query.isLoading),
    error: query.error ?? null,
    refetch: query.refetch,
  }
}
