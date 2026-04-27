import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { formatInTimeZone } from "date-fns-tz"
import { parseISO } from "date-fns"
import { supabase } from "@/lib/supabase"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import {
  getCurrentWeekStart,
  getSubmissionWindow,
  shiftWeekStart,
} from "@/lib/dates"
import {
  buildTeamMemberWithWeek,
  bucketPrioritiesByUser,
  completionRateAcrossRows,
  rowsToPrioritiesAndCompletions,
  type PriorityRow,
  type TeamMemberWithWeek,
} from "@/lib/teamMemberWeek"
import type { Company, Profile } from "@/types/database"

export const COMPANY_OVERVIEW_QUERY_KEY = ["company-overview"] as const

export type ProfileWithStatus = TeamMemberWithWeek

export interface ManagerGroup {
  manager: Profile
  reports: TeamMemberWithWeek[]
  teamSubmissionNumerator: number
  teamSubmissionDenominator: number
  teamSubmissionPct: number
  teamCompletionLastWeekPct: number
}

export interface CompanyChartPoint {
  weekStart: string
  label: string
  submissionPct: number
  /** Weighted completion (done / partial / not_done) across all priority rows that week. */
  completionPct: number
}

export interface CompanyOverviewStats {
  totalSubmissionRatePct: number
  totalSubmissionNumerator: number
  totalSubmissionDenominator: number
  totalCompletionRatePct: number
  activeManagerCount: number
  atRiskCount: number
  submissionWindowClosedForSelected: boolean
}

export interface UseCompanyOverviewResult {
  /** Company row for the signed-in CEO (from `useCompany`). */
  company: Company | null
  profiles: Profile[]
  profilesWithStatus: ProfileWithStatus[]
  managerGroups: ManagerGroup[]
  chartSeries: CompanyChartPoint[]
  stats: CompanyOverviewStats | null
  weekForSelector: string
  setWeekForSelector: (ws: string) => void
  currentWeekStart: string | null
  timezone: string | null
  isViewingCurrentWeek: boolean
  loading: boolean
  /** Soft fade while refetching after week change. */
  isWeekRefetching: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

export function useCompanyOverview(): UseCompanyOverviewResult {
  const { profile, loading: profileLoading } = useProfile()
  const companyQuery = useCompany()
  const company = companyQuery.data ?? null
  const timezone = company?.timezone ?? null
  const currentWeekStart = useMemo(
    () => (timezone ? getCurrentWeekStart(timezone) : null),
    [timezone],
  )

  const [selectedWeekStart, setSelectedWeekStartState] = useState<string | null>(
    null,
  )

  const selected = (selectedWeekStart ?? currentWeekStart) ?? ""

  const enabled =
    profile?.role === "ceo" &&
    !!profile.company_id &&
    !!timezone &&
    !!currentWeekStart &&
    selected.length > 0

  const query = useQuery({
    queryKey: [
      ...COMPANY_OVERVIEW_QUERY_KEY,
      profile?.company_id,
      selected,
      timezone,
      currentWeekStart,
    ],
    enabled: enabled && !!profile,
    queryFn: async () => {
      if (!profile || !timezone || !currentWeekStart || !selected) {
        return {
          profiles: [] as Profile[],
          selectedRows: [] as PriorityRow[],
          lastWeekRows: [] as PriorityRow[],
          chartRows: [] as PriorityRow[],
        }
      }

      const companyId = profile.company_id

      const { data: profilesRaw, error: pErr } = await supabase
        .from("profiles")
        .select("id, company_id, role, manager_id, full_name, email, created_at")
        .eq("company_id", companyId)
        .order("full_name", { ascending: true })

      if (pErr) throw pErr
      const profiles = (profilesRaw ?? []) as Profile[]

      const lastCompleted = shiftWeekStart(currentWeekStart, -1)
      const chartWeekStarts = Array.from({ length: 8 }, (_, i) =>
        shiftWeekStart(currentWeekStart, -7 + i),
      )

      const [sel, last, chartFull] = await Promise.all([
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .eq("company_id", companyId)
          .eq("week_start", selected)
          .order("slot", { ascending: true }),
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .eq("company_id", companyId)
          .eq("week_start", lastCompleted)
          .order("slot", { ascending: true }),
        supabase
          .from("priorities")
          .select(
            "id, user_id, company_id, week_start, slot, title, description, created_at, completions(priority_id, status, reason, completed_at)",
          )
          .eq("company_id", companyId)
          .in("week_start", chartWeekStarts)
          .order("week_start", { ascending: true })
          .order("slot", { ascending: true }),
      ])

      if (sel.error) throw sel.error
      if (last.error) throw last.error
      if (chartFull.error) throw chartFull.error

      return {
        profiles,
        selectedRows: (sel.data ?? []) as PriorityRow[],
        lastWeekRows: (last.data ?? []) as PriorityRow[],
        chartRows: (chartFull.data ?? []) as PriorityRow[],
      }
    },
  })

  const derived = useMemo(() => {
    if (!timezone || !currentWeekStart || !selected || !query.data) {
      return {
        profilesWithStatus: [] as ProfileWithStatus[],
        managerGroups: [] as ManagerGroup[],
        chartSeries: [] as CompanyChartPoint[],
        stats: null as CompanyOverviewStats | null,
      }
    }

    const { profiles, selectedRows, lastWeekRows, chartRows } = query.data
    const now = new Date()
    const denom = profiles.length

    const selectedByUser = bucketPrioritiesByUser(selectedRows)
    const lastByUser = bucketPrioritiesByUser(lastWeekRows)

    const profilesWithStatus: ProfileWithStatus[] = profiles.map((p) => {
      const rows = selectedByUser.get(p.id) ?? []
      return buildTeamMemberWithWeek(
        p,
        rows,
        selected,
        currentWeekStart,
        timezone,
        now,
      )
    })

    const byStatusId = new Map(
      profilesWithStatus.map((m) => [m.profile.id, m] as const),
    )

    let totalSubmissionNumerator = 0
    for (const p of profiles) {
      const rows = selectedByUser.get(p.id) ?? []
      const { priorities } = rowsToPrioritiesAndCompletions(rows)
      if (priorities.length > 0) totalSubmissionNumerator++
    }

    const totalSubmissionRatePct =
      denom > 0 ? Math.round((totalSubmissionNumerator / denom) * 100) : 0

    const totalCompletionRatePct = completionRateAcrossRows(lastWeekRows)

    const referencedManagerIds = new Set(
      profiles.map((p) => p.manager_id).filter((id): id is string => !!id),
    )
    const activeManagerCount = profiles.filter(
      (p) =>
        (p.role === "manager" || p.role === "ceo") &&
        referencedManagerIds.has(p.id),
    ).length

    const subClose = getSubmissionWindow(selected, timezone).close
    const submissionWindowClosedForSelected = now > subClose

    let atRiskCount = 0
    for (const p of profiles) {
      const rows = selectedByUser.get(p.id) ?? []
      const { priorities } = rowsToPrioritiesAndCompletions(rows)
      if (priorities.length === 0) atRiskCount++
    }

    const reportsByManager = new Map<string, Profile[]>()
    for (const p of profiles) {
      if (!p.manager_id) continue
      if (!reportsByManager.has(p.manager_id)) {
        reportsByManager.set(p.manager_id, [])
      }
      reportsByManager.get(p.manager_id)!.push(p)
    }

    const managerGroups: ManagerGroup[] = []
    for (const [managerId, team] of reportsByManager) {
      const manager = profiles.find((x) => x.id === managerId)
      if (!manager) continue

      let teamSubmissionNumerator = 0
      for (const rep of team) {
        const rows = selectedByUser.get(rep.id) ?? []
        const { priorities } = rowsToPrioritiesAndCompletions(rows)
        if (priorities.length > 0) teamSubmissionNumerator++
      }
      const teamSubmissionDenominator = team.length
      const teamSubmissionPct =
        teamSubmissionDenominator > 0
          ? Math.round((teamSubmissionNumerator / teamSubmissionDenominator) * 100)
          : 0

      const lastTeamRows: PriorityRow[] = []
      for (const rep of team) {
        lastTeamRows.push(...(lastByUser.get(rep.id) ?? []))
      }
      const teamCompletionLastWeekPct = completionRateAcrossRows(lastTeamRows)

      const reports = team
        .slice()
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((rep) => byStatusId.get(rep.id)!)

      managerGroups.push({
        manager,
        reports,
        teamSubmissionNumerator,
        teamSubmissionDenominator,
        teamSubmissionPct,
        teamCompletionLastWeekPct,
      })
    }

    managerGroups.sort((a, b) => {
      if (b.teamSubmissionPct !== a.teamSubmissionPct) {
        return b.teamSubmissionPct - a.teamSubmissionPct
      }
      return a.manager.full_name.localeCompare(b.manager.full_name)
    })

    const chartWeekStarts = Array.from({ length: 8 }, (_, i) =>
      shiftWeekStart(currentWeekStart, -7 + i),
    )
    const rowsByChartWeek = new Map<string, PriorityRow[]>()
    for (const ws of chartWeekStarts) {
      rowsByChartWeek.set(ws, [])
    }
    for (const row of chartRows) {
      const list = rowsByChartWeek.get(row.week_start)
      if (list) list.push(row)
    }

    const chartSeries: CompanyChartPoint[] = chartWeekStarts.map((ws) => {
      const weekRows = rowsByChartWeek.get(ws) ?? []
      const users = new Set<string>()
      for (const r of weekRows) users.add(r.user_id)
      const submissionPct = denom > 0 ? Math.round((users.size / denom) * 100) : 0
      const completionPct = completionRateAcrossRows(weekRows)
      const label = formatInTimeZone(
        parseISO(`${ws}T12:00:00Z`),
        timezone,
        "MMM d",
      )
      return { weekStart: ws, label, submissionPct, completionPct }
    })

    return {
      profilesWithStatus,
      managerGroups,
      chartSeries,
      stats: {
        totalSubmissionRatePct,
        totalSubmissionNumerator,
        totalSubmissionDenominator: denom,
        totalCompletionRatePct,
        activeManagerCount,
        atRiskCount,
        submissionWindowClosedForSelected,
      },
    }
  }, [query.data, timezone, currentWeekStart, selected])

  const isViewingCurrentWeek = selected === currentWeekStart

  return {
    company,
    profiles: query.data?.profiles ?? [],
    profilesWithStatus: derived.profilesWithStatus,
    managerGroups: derived.managerGroups,
    chartSeries: derived.chartSeries,
    stats: derived.stats,
    weekForSelector: selected,
    setWeekForSelector: setSelectedWeekStartState,
    currentWeekStart,
    timezone,
    isViewingCurrentWeek,
    loading:
      profileLoading ||
      companyQuery.isLoading ||
      (enabled && query.isLoading),
    isWeekRefetching:
      query.isFetching &&
      !query.isLoading &&
      !profileLoading &&
      !companyQuery.isLoading,
    error: query.error ?? null,
    refetch: query.refetch,
  }
}
