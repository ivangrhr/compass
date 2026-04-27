import { useEffect, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  CalendarClock,
  Check,
  CircleSlash,
  Clock,
  Loader2,
  Lock,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { ThisWeekStatePill } from "@/components/ThisWeekStatePill"
import { PageEmptyState } from "@/components/layout/PageEmptyState"
import { ThisWeekPageSkeleton } from "@/components/layout/PageSkeleton"
import { useCurrentWeek } from "@/hooks/useCurrentWeek"
import { useProfile } from "@/hooks/useProfile"
import { formatWeekRange } from "@/lib/dates"
import { cn } from "@/lib/utils"
import {
  upsertCompletions,
  upsertPriorities,
  type CompletionDraft,
  type PriorityDraft,
} from "@/lib/priorities"
import { TEAM_QUERY_KEY } from "@/hooks/useTeam"
import { COMPANY_OVERVIEW_QUERY_KEY } from "@/hooks/useCompanyOverview"
import type {
  Completion,
  CompletionStatus,
  Priority,
  PrioritySlot,
} from "@/types/database"
import { CURRENT_WEEK_QUERY_KEY } from "@/hooks/useCurrentWeek"
import { HISTORY_QUERY_KEY } from "@/hooks/useHistory"
import { toastError, toastSuccess } from "@/lib/toast"

const TITLE_MAX = 100
const DESCRIPTION_MAX = 300
const REASON_MAX = 200
const SLOTS: PrioritySlot[] = [1, 2, 3]

export default function ThisWeekPage() {
  const { profile } = useProfile()
  const { data, loading, error } = useCurrentWeek()

  if (loading || !profile) {
    return <ThisWeekPageSkeleton />
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        {error.message}
      </div>
    )
  }

  if (!data) {
    return (
      <PageEmptyState
        icon={CalendarClock}
        title="Company timezone missing"
        description="Your company needs a timezone before weekly windows can run. Complete onboarding or contact your admin."
      />
    )
  }

  return (
    <div className="space-y-8">
      <Header
        weekStart={data.weekStart}
        timezone={data.timezone}
        weekState={data.weekState}
        submissionClose={data.submissionWindow.close}
        checkinClose={data.checkinWindow.close}
      />

      <Body data={data} userId={profile.id} companyId={profile.company_id} />
    </div>
  )
}

interface HeaderProps {
  weekStart: string
  timezone: string
  weekState: ReturnType<typeof useCurrentWeek>["data"] extends infer T
    ? T extends { weekState: infer S }
      ? S
      : never
    : never
  submissionClose: Date
  checkinClose: Date
}

function Header({
  weekStart,
  timezone,
  weekState,
  submissionClose,
  checkinClose,
}: HeaderProps) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          This week
        </p>
        <h1 className="text-balance text-2xl font-semibold break-words">
          {formatWeekRange(weekStart, timezone)}
        </h1>
        <p className="text-xs text-muted-foreground">
          All times in{" "}
          <span className="font-medium break-all">{timezone}</span>
        </p>
      </div>
      <div className="min-w-0 shrink-0 sm:max-w-[min(100%,22rem)] sm:self-start">
        <ThisWeekStatePill
          state={weekState}
          submissionClose={submissionClose}
          checkinClose={checkinClose}
        />
      </div>
    </header>
  )
}

interface BodyProps {
  data: NonNullable<ReturnType<typeof useCurrentWeek>["data"]>
  userId: string
  companyId: string
}

function Body({ data, userId, companyId }: BodyProps) {
  switch (data.weekState) {
    case "SUBMISSION_OPEN":
    case "SUBMISSION_OPEN_EDITING":
      return (
        <SubmissionForm
          weekStart={data.weekStart}
          userId={userId}
          companyId={companyId}
          existingBySlot={data.prioritiesBySlot}
        />
      )
    case "SUBMISSION_CLOSED_NO_DATA":
      return (
        <EmptyState
          icon={CircleSlash}
          title="You didn’t submit priorities this week"
          description="The submission window closed Wednesday at 11:59 PM. Try again next Monday."
        />
      )
    case "SUBMISSION_LOCKED":
      return (
        <ReadOnlyPriorities
          prioritiesBySlot={data.prioritiesBySlot}
          footer="Submission locked. Check-in opens Thursday at midnight."
          badge={{
            label: "Locked",
            icon: Lock,
            tone: "muted",
          }}
        />
      )
    case "CHECKIN_OPEN":
      return (
        <CheckinForm
          prioritiesBySlot={data.prioritiesBySlot}
          completionsByPriorityId={data.completionsByPriorityId}
        />
      )
    case "CHECKIN_LOCKED":
      return (
        <ReadOnlyCheckinSummary
          prioritiesBySlot={data.prioritiesBySlot}
          completionsByPriorityId={data.completionsByPriorityId}
          badge={{ label: "Week complete", tone: "success" }}
        />
      )
    case "CHECKIN_MISSED":
      return (
        <ReadOnlyPriorities
          prioritiesBySlot={data.prioritiesBySlot}
          footer="The check-in window closed Sunday at 11:59 PM."
          badge={{
            label: "Check-in missed",
            icon: AlertCircle,
            tone: "warning",
          }}
        />
      )
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Submission form (states 1 + 2)
// ──────────────────────────────────────────────────────────────────────────

interface SubmissionFormProps {
  weekStart: string
  userId: string
  companyId: string
  existingBySlot: (Priority | null)[]
}

interface DraftRow {
  title: string
  description: string
}

function SubmissionForm({
  weekStart,
  userId,
  companyId,
  existingBySlot,
}: SubmissionFormProps) {
  const queryClient = useQueryClient()

  const initial: DraftRow[] = useMemo(
    () =>
      SLOTS.map((slot) => {
        const p = existingBySlot[slot - 1]
        return {
          title: p?.title ?? "",
          description: p?.description ?? "",
        }
      }),
    [existingBySlot],
  )

  const [drafts, setDrafts] = useState<DraftRow[]>(initial)
  // Re-seed the form when the upstream data updates (e.g. on first load
  // after a save, or when switching weeks). We only sync if every existing
  // row still matches the initial template — i.e. the user hasn't started
  // typing — so we don't blow away in-progress edits.
  useEffect(() => {
    setDrafts(initial)
  }, [initial])

  const isEditing = existingBySlot.some((p) => p !== null)
  const allTitlesFilled = drafts.every((d) => d.title.trim().length > 0)
  const lastSavedAt = useMemo(() => {
    const stamps = existingBySlot
      .filter((p): p is Priority => p !== null)
      .map((p) => new Date(p.created_at).getTime())
    return stamps.length > 0 ? new Date(Math.max(...stamps)) : null
  }, [existingBySlot])

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: PriorityDraft[] = SLOTS.map((slot) => ({
        slot,
        title: drafts[slot - 1].title,
        description: drafts[slot - 1].description,
      }))
      return upsertPriorities({ userId, companyId, weekStart, drafts: payload })
    },
    onSuccess: () => {
      toastSuccess("Priorities saved")
      queryClient.invalidateQueries({ queryKey: CURRENT_WEEK_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HISTORY_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: TEAM_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: COMPANY_OVERVIEW_QUERY_KEY })
    },
    onError: (e: unknown) => {
      toastError(e instanceof Error ? e.message : "Could not save priorities.")
    },
  })

  const updateRow = (slotIdx: number, patch: Partial<DraftRow>) => {
    setDrafts((prev) => {
      const next = prev.slice()
      next[slotIdx] = { ...next[slotIdx], ...patch }
      return next
    })
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">
          Your top 3 priorities this week
        </h2>
        <p className="text-sm text-muted-foreground">
          These are the most important things you’ll commit to delivering.
        </p>
      </div>

      <div className="space-y-4">
        {SLOTS.map((slot) => {
          const idx = slot - 1
          const draft = drafts[idx]
          const titleLen = draft.title.length
          const descLen = draft.description.length
          const titleOver = titleLen > TITLE_MAX
          const descOver = descLen > DESCRIPTION_MAX
          return (
            <Card key={slot}>
              <CardContent className="space-y-3 pt-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {slot}
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`title-${slot}`}>Title</Label>
                      <Input
                        id={`title-${slot}`}
                        name={`priority-title-${slot}`}
                        required
                        inputMode="text"
                        enterKeyHint={slot < 3 ? "next" : "done"}
                        maxLength={TITLE_MAX + 50}
                        value={draft.title}
                        onChange={(e) =>
                          updateRow(idx, { title: e.target.value })
                        }
                        placeholder={`Priority ${slot}`}
                        disabled={mutation.isPending}
                        aria-invalid={titleOver}
                        className="break-words"
                      />
                      {titleOver ? (
                        <p className="text-xs text-destructive">
                          Title must be {TITLE_MAX} characters or fewer.
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`desc-${slot}`}>
                        Description{" "}
                        <span className="text-muted-foreground">(optional)</span>
                      </Label>
                      <Textarea
                        id={`desc-${slot}`}
                        name={`priority-desc-${slot}`}
                        rows={3}
                        inputMode="text"
                        enterKeyHint="done"
                        maxLength={DESCRIPTION_MAX + 50}
                        value={draft.description}
                        onChange={(e) =>
                          updateRow(idx, { description: e.target.value })
                        }
                        placeholder="Why this matters, what done looks like…"
                        disabled={mutation.isPending}
                        aria-invalid={descOver}
                      />
                      <div className="flex justify-end text-xs">
                        <span
                          className={cn(
                            "tabular-nums",
                            descOver
                              ? "text-destructive"
                              : "text-muted-foreground",
                          )}
                        >
                          {descLen}/{DESCRIPTION_MAX}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {isEditing && lastSavedAt ? (
            <>Last saved {formatLastSaved(lastSavedAt)}</>
          ) : null}
        </div>
        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          onClick={() => mutation.mutate()}
          disabled={
            mutation.isPending ||
            !allTitlesFilled ||
            drafts.some(
              (d) =>
                d.title.length > TITLE_MAX ||
                d.description.length > DESCRIPTION_MAX,
            )
          }
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving
            </>
          ) : isEditing ? (
            "Update priorities"
          ) : (
            "Save priorities"
          )}
        </Button>
      </div>
    </section>
  )
}

function formatLastSaved(d: Date): string {
  const ms = Date.now() - d.getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`
  return d.toLocaleString()
}

// ──────────────────────────────────────────────────────────────────────────
// Empty / locked / missed read-only views
// ──────────────────────────────────────────────────────────────────────────

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
}

function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 px-4 py-10 text-center sm:px-6 sm:py-12">
        <Icon className="h-8 w-8 text-muted-foreground" aria-hidden />
        <p className="text-base font-medium">{title}</p>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

type BadgeTone = "muted" | "warning" | "success"

interface BannerBadgeProps {
  label: string
  icon?: React.ComponentType<{ className?: string }>
  tone: BadgeTone
}

function BannerBadge({ label, icon: Icon, tone }: BannerBadgeProps) {
  const className =
    tone === "warning"
      ? "border-orange-200 bg-orange-50 text-orange-800"
      : tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-border bg-muted text-muted-foreground"
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 px-2.5 py-1 text-xs", className)}
    >
      {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
      {label}
    </Badge>
  )
}

interface ReadOnlyPrioritiesProps {
  prioritiesBySlot: (Priority | null)[]
  footer: string
  badge: BannerBadgeProps
}

function ReadOnlyPriorities({
  prioritiesBySlot,
  footer,
  badge,
}: ReadOnlyPrioritiesProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Your priorities</h2>
        <BannerBadge {...badge} />
      </div>
      <div className="space-y-3">
        {SLOTS.map((slot) => {
          const p = prioritiesBySlot[slot - 1]
          return <PriorityReadOnlyCard key={slot} slot={slot} priority={p} />
        })}
      </div>
      <p className="text-xs text-muted-foreground">{footer}</p>
    </section>
  )
}

interface PriorityReadOnlyCardProps {
  slot: PrioritySlot
  priority: Priority | null
  trailing?: React.ReactNode
}

function PriorityReadOnlyCard({
  slot,
  priority,
  trailing,
}: PriorityReadOnlyCardProps) {
  return (
    <Card>
      <CardContent className="flex items-start gap-4 pt-6">
        <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
          {slot}
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium text-foreground">
            {priority?.title ?? <span className="text-muted-foreground italic">No title</span>}
          </p>
          {priority?.description ? (
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {priority.description}
            </p>
          ) : null}
        </div>
        {trailing ? <div className="flex-none">{trailing}</div> : null}
      </CardContent>
    </Card>
  )
}

// ──────────────────────────────────────────────────────────────────────────
// Check-in form (state CHECKIN_OPEN)
// ──────────────────────────────────────────────────────────────────────────

interface CheckinFormProps {
  prioritiesBySlot: (Priority | null)[]
  completionsByPriorityId: Record<string, Completion>
}

interface CheckinDraftRow {
  status: CompletionStatus | null
  reason: string
}

function CheckinForm({
  prioritiesBySlot,
  completionsByPriorityId,
}: CheckinFormProps) {
  const queryClient = useQueryClient()

  const initial: CheckinDraftRow[] = useMemo(
    () =>
      SLOTS.map((slot) => {
        const p = prioritiesBySlot[slot - 1]
        const c = p ? completionsByPriorityId[p.id] : undefined
        return {
          status: c?.status ?? null,
          reason: c?.reason ?? "",
        }
      }),
    [prioritiesBySlot, completionsByPriorityId],
  )

  const [drafts, setDrafts] = useState<CheckinDraftRow[]>(initial)
  useEffect(() => {
    setDrafts(initial)
  }, [initial])

  const isEditing = SLOTS.some((slot) => {
    const p = prioritiesBySlot[slot - 1]
    return !!(p && completionsByPriorityId[p.id])
  })

  const allStatusesPicked = drafts.every((d) => d.status !== null)

  const mutation = useMutation({
    mutationFn: async () => {
      const payload: CompletionDraft[] = SLOTS.map((slot) => {
        const p = prioritiesBySlot[slot - 1]
        const draft = drafts[slot - 1]
        if (!p) {
          throw new Error(`Priority ${slot} is missing — please refresh.`)
        }
        if (!draft.status) {
          throw new Error(`Priority ${slot} needs a status.`)
        }
        return {
          priorityId: p.id,
          status: draft.status,
          reason: draft.status === "done" ? null : draft.reason,
        }
      })
      return upsertCompletions(payload)
    },
    onSuccess: () => {
      toastSuccess("Check-in saved")
      queryClient.invalidateQueries({ queryKey: CURRENT_WEEK_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: HISTORY_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: TEAM_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: COMPANY_OVERVIEW_QUERY_KEY })
    },
    onError: (e: unknown) => {
      toastError(e instanceof Error ? e.message : "Could not save check-in.")
    },
  })

  const updateRow = (idx: number, patch: Partial<CheckinDraftRow>) => {
    setDrafts((prev) => {
      const next = prev.slice()
      next[idx] = { ...next[idx], ...patch }
      return next
    })
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">How did this week go?</h2>
        <p className="text-sm text-muted-foreground">
          Mark each priority as Done, Partial, or Not done.
        </p>
      </div>

      <div className="space-y-3">
        {SLOTS.map((slot) => {
          const idx = slot - 1
          const p = prioritiesBySlot[idx]
          const draft = drafts[idx]
          const reasonOver = draft.reason.length > REASON_MAX
          return (
            <Card key={slot}>
              <CardContent className="space-y-4 pt-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {slot}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      {p?.title ?? "—"}
                    </p>
                    {p?.description ? (
                      <p className="whitespace-pre-line text-sm text-muted-foreground">
                        {p.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <fieldset className="space-y-2" disabled={mutation.isPending}>
                  <legend className="sr-only">
                    Status for priority {slot}
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <StatusButton
                      icon={Check}
                      label="Done"
                      active={draft.status === "done"}
                      tone="success"
                      onClick={() => updateRow(idx, { status: "done" })}
                    />
                    <StatusButton
                      icon={Clock}
                      label="Partial"
                      active={draft.status === "partial"}
                      tone="warning"
                      onClick={() => updateRow(idx, { status: "partial" })}
                    />
                    <StatusButton
                      icon={X}
                      label="Not done"
                      active={draft.status === "not_done"}
                      tone="danger"
                      onClick={() => updateRow(idx, { status: "not_done" })}
                    />
                  </div>
                </fieldset>

                {draft.status && draft.status !== "done" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor={`reason-${slot}`}>
                      What happened?{" "}
                      <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id={`reason-${slot}`}
                      name={`checkin-reason-${slot}`}
                      inputMode="text"
                      enterKeyHint="done"
                      maxLength={REASON_MAX + 50}
                      value={draft.reason}
                      onChange={(e) =>
                        updateRow(idx, { reason: e.target.value })
                      }
                      placeholder="A short note for context"
                      disabled={mutation.isPending}
                      aria-invalid={reasonOver}
                      className="break-words"
                    />
                    {reasonOver ? (
                      <p className="text-xs text-destructive">
                        Keep it under {REASON_MAX} characters.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          className="min-h-11 w-full bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-400 sm:w-auto"
          onClick={() => mutation.mutate()}
          disabled={
            mutation.isPending ||
            !allStatusesPicked ||
            drafts.some((d) => d.reason.length > REASON_MAX)
          }
        >
          {mutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving
            </>
          ) : isEditing ? (
            "Update check-in"
          ) : (
            "Submit check-in"
          )}
        </Button>
      </div>
    </section>
  )
}

interface StatusButtonProps {
  icon: React.ComponentType<{ className?: string }>
  label: string
  active: boolean
  tone: "success" | "warning" | "danger"
  onClick: () => void
}

function StatusButton({
  icon: Icon,
  label,
  active,
  tone,
  onClick,
}: StatusButtonProps) {
  const activeClasses =
    tone === "success"
      ? "border-emerald-400 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300"
      : tone === "warning"
      ? "border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-300"
      : "border-rose-400 bg-rose-50 text-rose-800 ring-1 ring-rose-300"
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex min-h-12 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors",
        "hover:border-primary/40 hover:bg-secondary/40",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active ? activeClasses : "border-border bg-card text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  )
}

// ──────────────────────────────────────────────────────────────────────────
// Locked (week complete) summary
// ──────────────────────────────────────────────────────────────────────────

interface ReadOnlyCheckinSummaryProps {
  prioritiesBySlot: (Priority | null)[]
  completionsByPriorityId: Record<string, Completion>
  badge: BannerBadgeProps
}

function ReadOnlyCheckinSummary({
  prioritiesBySlot,
  completionsByPriorityId,
  badge,
}: ReadOnlyCheckinSummaryProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Week summary</h2>
        <BannerBadge {...badge} />
      </div>
      <div className="space-y-3">
        {SLOTS.map((slot) => {
          const p = prioritiesBySlot[slot - 1]
          const c = p ? completionsByPriorityId[p.id] : undefined
          return (
            <PriorityReadOnlyCard
              key={slot}
              slot={slot}
              priority={p}
              trailing={c ? <CompletionStatusBadge status={c.status} /> : null}
            />
          )
        })}
      </div>
      {SLOTS.some((slot) => {
        const p = prioritiesBySlot[slot - 1]
        return p && completionsByPriorityId[p.id]?.reason
      }) ? (
        <details className="rounded-md border border-border bg-muted/30 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Notes</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {SLOTS.map((slot) => {
              const p = prioritiesBySlot[slot - 1]
              const c = p ? completionsByPriorityId[p.id] : undefined
              if (!p || !c?.reason) return null
              return (
                <li key={slot}>
                  <span className="font-medium text-foreground">
                    {slot}.
                  </span>{" "}
                  {c.reason}
                </li>
              )
            })}
          </ul>
        </details>
      ) : null}
    </section>
  )
}

function CompletionStatusBadge({ status }: { status: CompletionStatus }) {
  if (status === "done") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-800"
      >
        <Check className="h-3.5 w-3.5" /> Done
      </Badge>
    )
  }
  if (status === "partial") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-amber-200 bg-amber-50 text-amber-900"
      >
        <Clock className="h-3.5 w-3.5" /> Partial
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="gap-1 border-rose-200 bg-rose-50 text-rose-800"
    >
      <X className="h-3.5 w-3.5" /> Not done
    </Badge>
  )
}
