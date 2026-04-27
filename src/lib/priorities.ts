/**
 * Priority + completion writes for the /this-week flow.
 *
 * These helpers wrap the Supabase upserts using the unique keys we
 * verified live in the database:
 *   - priorities: UNIQUE (user_id, week_start, slot)
 *   - completions: PRIMARY KEY (priority_id)
 *
 * Time-window enforcement is intentionally CLIENT-SIDE only for MVP. RLS
 * does not check whether `now()` falls inside the submission/check-in
 * window. That's documented as a Phase 2 hardening: the page already
 * disables the controls outside the window, so a determined user crafting
 * a raw HTTP request would have to bypass the UI to submit late. Tracked.
 */

import { supabase } from "@/lib/supabase"
import type {
  Completion,
  CompletionStatus,
  Priority,
  PrioritySlot,
} from "@/types/database"

export interface PriorityDraft {
  slot: PrioritySlot
  title: string
  description: string | null
}

/**
 * Upsert all 3 priorities for one (user, week). Returns the saved rows.
 *
 * We use the unique constraint (user_id, week_start, slot) so re-saving a
 * slot replaces the existing row in place — same `id`, no orphaned
 * completions, etc. Empty-trim the inputs and reject submissions where
 * any title is blank.
 */
export async function upsertPriorities(args: {
  userId: string
  companyId: string
  weekStart: string
  drafts: PriorityDraft[]
}): Promise<Priority[]> {
  const { userId, companyId, weekStart, drafts } = args

  if (drafts.length !== 3) {
    throw new Error("Exactly 3 priorities are required.")
  }

  const cleaned = drafts.map((d) => ({
    slot: d.slot,
    title: d.title.trim(),
    description: d.description?.trim() || null,
  }))

  for (const d of cleaned) {
    if (d.title.length === 0) {
      throw new Error(`Priority ${d.slot}: title is required.`)
    }
    if (d.title.length > 100) {
      throw new Error(`Priority ${d.slot}: title must be 100 characters or fewer.`)
    }
    if (d.description && d.description.length > 300) {
      throw new Error(
        `Priority ${d.slot}: description must be 300 characters or fewer.`,
      )
    }
  }

  const rows = cleaned.map((d) => ({
    user_id: userId,
    company_id: companyId,
    week_start: weekStart,
    slot: d.slot,
    title: d.title,
    description: d.description,
  }))

  const { data, error } = await supabase
    .from("priorities")
    .upsert(rows, { onConflict: "user_id,week_start,slot" })
    .select(
      "id, user_id, company_id, week_start, slot, title, description, created_at",
    )

  if (error) throw error
  return (data ?? []) as Priority[]
}

export interface CompletionDraft {
  priorityId: string
  status: CompletionStatus
  reason: string | null
}

/**
 * Upsert all 3 completions for the user's current week. The `completions`
 * table's PK is `priority_id`, so the conflict target is just that single
 * column.
 */
export async function upsertCompletions(
  drafts: CompletionDraft[],
): Promise<Completion[]> {
  if (drafts.length !== 3) {
    throw new Error("Exactly 3 completions are required.")
  }
  for (const d of drafts) {
    if (d.reason && d.reason.length > 200) {
      throw new Error("Reason must be 200 characters or fewer.")
    }
  }

  const rows = drafts.map((d) => ({
    priority_id: d.priorityId,
    status: d.status,
    reason: d.reason?.trim() || null,
  }))

  const { data, error } = await supabase
    .from("completions")
    .upsert(rows, { onConflict: "priority_id" })
    .select("priority_id, status, reason, completed_at")

  if (error) throw error
  return (data ?? []) as Completion[]
}
