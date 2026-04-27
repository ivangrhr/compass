import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { formatInTimeZone } from "date-fns-tz"
import { parseISO } from "date-fns"
import { supabase } from "@/lib/supabase"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import { getCurrentWeekStart, getSubmissionWindow, shiftWeekStart } from "@/lib/dates"
import {
  buildTeamMemberWithWeek,
  bucketPrioritiesByUser,
  completionRateAcrossRows,
  lastWeekZeroDone,
  rowsToPrioritiesAndCompletions,
  type PriorityRow,
  type TeamMemberWithWeek,
  type TeamMemberWeekStatus,
} from "@/lib/teamMemberWeek"
import type { Profile } from "@/types/database"

export const TEAM_QUERY_KEY = ["team-dashboard"] as const

export type { TeamMemberWithWeek, TeamMemberWeekStatus }

export interface TeamStats {
  submissionLabel: string
  submissionPct: number
  lastCompletedWeekStart: string
  completionLastWeekPct: number
  atRiskCount: number
}

export interface TeamChartWeek {
  weekStart: string
  label: string
  completionPct: number
}

export interface UseTeamResult {
  reports: TeamMemberWithWeek[]
  stats: TeamStats | null
  /** Team-wide weighted completion % by week (last 8 weeks, oldest first). */
  teamChartSeries: TeamChartWeek[]
  /** Resolved Monday for the week selector (never null once `currentWeekStart` exists). */
  weekForSelector: string
  setWeekForSelector: (ws: string) => void
  currentWeekStart: string | null
  timezone: string | null
  isViewingCurrentWeek: boolean
  loading: boolean
  /** True while refetching after week change (initial load uses `loading`). */
  isWeekRefetching: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

export function useTeam(): UseTeamResult {
  const { profile, loading: profileLoading } = useProfile()
  const companyQuery = useCompany()
  const company = companyQuery.data ?? null
  const timezone = company?.timezone ?? null
  const currentWeekStart = useMemo(
    () => (timezone ? getCurrentWeekStart(timezone) : null),
    [timezone],
  )

  const [selectedWeekStart, setSelectedWeekStartState] = useState<string | null>(null)

  const selected = (selectedWeekStart ?? currentWeekStart) ?? ""

  const enabled =
    !!profile?.id &&
    (profile.role === "manager" || profile.role === "ceo") &&
    !!timezone &&
    !!currentWeekStart &&
    selected.length > 0

  const query = useQuery({
    queryKey: [...TEAM_QUERY_KEY, profile?.id, selected, timezone, currentWeekStart],
    enabled: enabled && !!profile,
    queryFn: async () => {
      if (!profile || !timezone || !currentWeekStart || !selected) {
        return {
          reportsRaw: [] as Profile[],
          selectedRows: [] as PriorityRow[],
          currentRows: [] as PriorityRow[],
          lastRows: [] as PriorityRow[],
          chartRows: [] as PriorityRow[],
        }
      }

      const { data: reportsRaw, error: repErr } = await supabase
        .from("profiles")
        .select("id, company_id, role, manager_id, full_name, email, created_at")
        .eq("manager_id", profile.id)
        .order("full_name", { ascending: true })

      if (repErr) throw repErr
      const reports = (reportsRaw ?? []) as Profile[]
      if (reports.length === 0) {
        return {
          reportsRaw: reports,
          selectedRows: [],
          currentRows: [],
          lastRows: [],
          chartRows: [] as PriorityRow[],
        }
      }

      const ids = reports.map((r) => r.id)
      const lastCompleted = shiftWeekStart(currentWeekStart, -1)
      const chartWeekStarts = Array.from({ length: 8 }, (_, i) =>
        shiftWeekStart(currentWeekStart, -7 + i),
      )

      const [sel, cur, last, chart] = await Promise.all([
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .in("user_id", ids)
          .eq("week_start", selected)
          .order("slot", { ascending: true }),
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .in("user_id", ids)
          .eq("week_start", currentWeekStart)
          .order("slot", { ascending: true }),
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .in("user_id", ids)
          .eq("week_start", lastCompleted)
          .order("slot", { ascending: true }),
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .in("user_id", ids)
          .in("week_start", chartWeekStarts)
          .order("week_start", { ascending: true })
          .order("slot", { ascending: true }),
      ])

      if (sel.error) throw sel.error
      if (cur.error) throw cur.error
      if (last.error) throw last.error
      if (chart.error) throw chart.error

      return {
        reportsRaw: reports,
        selectedRows: (sel.data ?? []) as PriorityRow[],
        currentRows: (cur.data ?? []) as PriorityRow[],
        lastRows: (last.data ?? []) as PriorityRow[],
        chartRows: (chart.data ?? []) as PriorityRow[],
      }
    },
  })

  const { reports, stats, teamChartSeries } = useMemo(() => {
    if (!timezone || !currentWeekStart || !selected || !query.data) {
      return {
        reports: [] as TeamMemberWithWeek[],
        stats: null as TeamStats | null,
        teamChartSeries: [] as TeamChartWeek[],
      }
    }

    const { reportsRaw, selectedRows, currentRows, lastRows, chartRows } =
      query.data
    const lastCompleted = shiftWeekStart(currentWeekStart, -1)
    const nowInner = new Date()

    const selByUser = bucketPrioritiesByUser(selectedRows)
    const curByUser = bucketPrioritiesByUser(currentRows)
    const lastByUser = bucketPrioritiesByUser(lastRows)

    const denom = reportsRaw.length
    let withSub = 0
    const reports: TeamMemberWithWeek[] = reportsRaw.map((p) => {
      const rows = selByUser.get(p.id) ?? []
      if (rowsToPrioritiesAndCompletions(rows).priorities.length > 0) withSub++
      return buildTeamMemberWithWeek(
        p,
        rows,
        selected,
        currentWeekStart,
        timezone,
        nowInner,
      )
    })

    const submissionPct = denom > 0 ? Math.round((withSub / denom) * 100) : 0
    const submissionLabel =
      denom > 0 ? `${withSub} of ${denom} (${submissionPct}%)` : "0 of 0 (0%)"

    const completionLastWeekPct = completionRateAcrossRows(lastRows)

    const subCloseCurrent = getSubmissionWindow(currentWeekStart, timezone).close
    let atRisk = 0
    for (const p of reportsRaw) {
      const curR = curByUser.get(p.id) ?? []
      const { priorities: cp } = rowsToPrioritiesAndCompletions(curR)
      const missCurrent =
        nowInner > subCloseCurrent && cp.length === 0

      const lastR = lastByUser.get(p.id) ?? []
      const { priorities: lp, completionsByPriorityId: lc } =
        rowsToPrioritiesAndCompletions(lastR)
      const missLastDone = lastWeekZeroDone(lp, lc)

      if (missCurrent || missLastDone) atRisk++
    }

    const chartWeekStarts = Array.from({ length: 8 }, (_, i) =>
      shiftWeekStart(currentWeekStart, -7 + i),
    )
    const byWeekChart = new Map<string, PriorityRow[]>()
    for (const ws of chartWeekStarts) {
      byWeekChart.set(ws, [])
    }
    for (const row of chartRows) {
      const bucket = byWeekChart.get(row.week_start)
      if (bucket) bucket.push(row)
    }
    const teamChartSeries: TeamChartWeek[] = chartWeekStarts.map((ws) => {
      const rows = byWeekChart.get(ws) ?? []
      return {
        weekStart: ws,
        label: formatInTimeZone(
          parseISO(`${ws}T12:00:00Z`),
          timezone,
          "MMM d",
        ),
        completionPct: completionRateAcrossRows(rows),
      }
    })

    return {
      reports,
      stats: {
        submissionLabel,
        submissionPct,
        lastCompletedWeekStart: lastCompleted,
        completionLastWeekPct,
        atRiskCount: atRisk,
      },
      teamChartSeries,
    }
  }, [query.data, timezone, currentWeekStart, selected])

  const isViewingCurrentWeek = selected === currentWeekStart
  const isWeekRefetching =
    query.isFetching && !query.isLoading && !profileLoading && !companyQuery.isLoading

  return {
    reports,
    stats,
    teamChartSeries,
    weekForSelector: selected,
    setWeekForSelector: setSelectedWeekStartState,
    currentWeekStart,
    timezone,
    isViewingCurrentWeek,
    loading: profileLoading || companyQuery.isLoading || (enabled && query.isLoading),
    isWeekRefetching,
    error: query.error ?? null,
    refetch: query.refetch,
  }
}
