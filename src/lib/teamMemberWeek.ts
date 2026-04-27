import {
  getCheckinWindow,
  getSubmissionWindow,
} from "@/lib/dates"
import { weightStatus } from "@/hooks/useHistory"
import type { Completion, Priority, Profile } from "@/types/database"

export type TeamMemberWeekStatus =
  | "no_submission"
  | "partial_submission"
  | "fully_submitted"
  | "checked_in"
  | "check_in_missed"

export interface TeamMemberWithWeek {
  profile: Profile
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
  status: TeamMemberWeekStatus
  pulseNoSubmission: boolean
  weekCompletionPct: number | null
  doneThisWeek: number
}

export type PriorityRow = Priority & {
  completions: Completion[] | Completion | null
}

export function firstCompletion(row: PriorityRow): Completion | null {
  const c = row.completions
  if (!c) return null
  if (Array.isArray(c)) return (c[0] as Completion | undefined) ?? null
  return c as Completion
}

export function bucketPrioritiesByUser(
  rows: PriorityRow[],
): Map<string, PriorityRow[]> {
  const m = new Map<string, PriorityRow[]>()
  for (const row of rows) {
    const uid = row.user_id
    if (!m.has(uid)) m.set(uid, [])
    m.get(uid)!.push(row)
  }
  return m
}

export function deriveMemberStatus(args: {
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
  weekStart: string
  currentWeekStart: string
  timezone: string
  now: Date
}): { status: TeamMemberWeekStatus; pulseNoSubmission: boolean } {
  const { priorities, completionsByPriorityId, weekStart, currentWeekStart, timezone, now } =
    args
  const n = priorities.length
  const sub = getSubmissionWindow(weekStart, timezone)
  const chk = getCheckinWindow(weekStart, timezone)
  const nComp = priorities.filter((p) => completionsByPriorityId[p.id]).length

  const pulseNoSubmission =
    weekStart === currentWeekStart && n === 0 && now <= sub.close

  if (n === 0) return { status: "no_submission", pulseNoSubmission }
  if (n < 3) return { status: "partial_submission", pulseNoSubmission: false }

  if (nComp === 0) {
    if (now > chk.close) return { status: "check_in_missed", pulseNoSubmission: false }
    return { status: "fully_submitted", pulseNoSubmission: false }
  }

  if (nComp < 3 && now > chk.close) {
    return { status: "check_in_missed", pulseNoSubmission: false }
  }

  return { status: "checked_in", pulseNoSubmission: false }
}

export function weekWeightedPct(
  priorities: Priority[],
  completionsByPriorityId: Record<string, Completion>,
): number | null {
  if (priorities.length === 0) return null
  let w = 0
  for (const p of priorities) {
    const c = completionsByPriorityId[p.id]
    if (c) w += weightStatus(c.status)
  }
  return Math.round((w / priorities.length) * 100)
}

export function doneThisWeekCount(
  priorities: Priority[],
  completionsByPriorityId: Record<string, Completion>,
): number {
  return priorities.filter((p) => completionsByPriorityId[p.id]?.status === "done").length
}

export function rowsToPrioritiesAndCompletions(rows: PriorityRow[]): {
  priorities: Priority[]
  completionsByPriorityId: Record<string, Completion>
} {
  const priorities: Priority[] = []
  const completionsByPriorityId: Record<string, Completion> = {}
  for (const row of rows) {
    priorities.push({
      id: row.id,
      user_id: row.user_id,
      company_id: row.company_id,
      week_start: row.week_start,
      slot: row.slot,
      title: row.title,
      description: row.description,
      created_at: row.created_at,
    })
    const c = firstCompletion(row)
    if (c) completionsByPriorityId[c.priority_id] = c
  }
  priorities.sort((a, b) => a.slot - b.slot)
  return { priorities, completionsByPriorityId }
}

export function completionRateAcrossRows(rows: PriorityRow[]): number {
  if (rows.length === 0) return 0
  let w = 0
  for (const row of rows) {
    const c = firstCompletion(row)
    if (c) w += weightStatus(c.status)
  }
  return Math.round((w / rows.length) * 100)
}

export function lastWeekZeroDone(
  priorities: Priority[],
  comp: Record<string, Completion>,
): boolean {
  if (priorities.length === 0) return false
  for (const p of priorities) {
    const c = comp[p.id]
    if (!c || c.status !== "done") return true
  }
  return false
}

export function buildTeamMemberWithWeek(
  profile: Profile,
  rows: PriorityRow[],
  weekStart: string,
  currentWeekStart: string,
  timezone: string,
  now: Date,
): TeamMemberWithWeek {
  const { priorities, completionsByPriorityId } = rowsToPrioritiesAndCompletions(rows)
  const { status, pulseNoSubmission } = deriveMemberStatus({
    priorities,
    completionsByPriorityId,
    weekStart,
    currentWeekStart,
    timezone,
    now,
  })
  return {
    profile,
    priorities,
    completionsByPriorityId,
    status,
    pulseNoSubmission,
    weekCompletionPct: weekWeightedPct(priorities, completionsByPriorityId),
    doneThisWeek: doneThisWeekCount(priorities, completionsByPriorityId),
  }
}
