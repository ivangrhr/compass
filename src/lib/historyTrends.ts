import { formatInTimeZone } from "date-fns-tz"
import { parseISO } from "date-fns"
import { shiftWeekStart } from "@/lib/dates"
import type { Completion, Priority } from "@/types/database"

/** Mirrors `WeekHistoryItem` fields used for trends (avoids hook import cycles). */
export type TrendWeekSource = {
  weekStart: string
  state: "complete" | "submitted_only" | "no_submission" | "in_progress"
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
}

export interface PersonalTrendWeek {
  weekStart: string
  label: string
  /** 0 or 100 for line chart (not submitted / submitted). */
  submissionPct: number
  /** Share of priorities marked done that week (0–100). */
  completionDonePct: number
}

export interface StreakSquareWeek {
  weekStart: string
  label: string
  kind: "full" | "submitted" | "empty"
}

export function buildWeekHistoryMap(
  pastWeeks: TrendWeekSource[],
  currentWeek: TrendWeekSource | null,
): Map<string, TrendWeekSource> {
  const m = new Map<string, TrendWeekSource>()
  for (const w of pastWeeks) m.set(w.weekStart, w)
  if (currentWeek) m.set(currentWeek.weekStart, currentWeek)
  return m
}

/** Oldest → newest, ending at `currentMonday` (inclusive). */
export function lastNMondayStarts(currentMonday: string, n: number): string[] {
  const weeks: string[] = []
  for (let i = 0; i < n; i++) {
    weeks.push(shiftWeekStart(currentMonday, -(n - 1) + i))
  }
  return weeks
}

export function buildPersonalTrend12(
  currentMonday: string,
  timezone: string,
  map: Map<string, TrendWeekSource>,
): PersonalTrendWeek[] {
  const starts = lastNMondayStarts(currentMonday, 12)
  return starts.map((weekStart) => {
    const item = map.get(weekStart)
    const nPri = item?.priorities.length ?? 0
    let done = 0
    if (item && nPri > 0) {
      for (const p of item.priorities) {
        const c = item.completionsByPriorityId[p.id]
        if (c?.status === "done") done++
      }
    }
    const completionDonePct =
      nPri > 0 ? Math.round((done / nPri) * 100) : 0
    const submissionPct = nPri > 0 ? 100 : 0
    const label = formatInTimeZone(
      parseISO(`${weekStart}T12:00:00Z`),
      timezone,
      "MMM d",
    )
    return {
      weekStart,
      label,
      submissionPct,
      completionDonePct,
    }
  })
}

export function buildStreakSquares8(
  currentMonday: string,
  timezone: string,
  map: Map<string, TrendWeekSource>,
): StreakSquareWeek[] {
  const starts = lastNMondayStarts(currentMonday, 8)
  return starts.map((weekStart) => {
    const item = map.get(weekStart)
    const label = formatInTimeZone(
      parseISO(`${weekStart}T12:00:00Z`),
      timezone,
      "MMM d, yyyy",
    )
    if (!item || item.priorities.length === 0) {
      return { weekStart, label, kind: "empty" as const }
    }
    if (item.state === "complete") {
      return { weekStart, label, kind: "full" as const }
    }
    if (item.state === "submitted_only") {
      return { weekStart, label, kind: "submitted" as const }
    }
    if (item.state === "in_progress") {
      return {
        weekStart,
        label,
        kind: "submitted" as const,
      }
    }
    return { weekStart, label, kind: "empty" as const }
  })
}
