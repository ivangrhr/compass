import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { RoleBadge } from "@/components/RoleBadge"
import { cn } from "@/lib/utils"
import type { TeamMemberWithWeek } from "@/lib/teamMemberWeek"
import type { Completion, Priority } from "@/types/database"

interface TeamMemberCardProps {
  member: TeamMemberWithWeek
}

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function statusPill(member: TeamMemberWithWeek): {
  label: string
  className: string
  pulse?: boolean
} {
  const n = member.priorities.length
  const pct = member.weekCompletionPct

  switch (member.status) {
    case "no_submission":
      return {
        label: "Not submitted",
        className: member.pulseNoSubmission
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-border bg-muted text-muted-foreground",
        pulse: member.pulseNoSubmission,
      }
    case "partial_submission":
      return {
        label: `Submitted · ${n}/3`,
        className: "border-amber-200 bg-amber-50 text-amber-900",
      }
    case "fully_submitted":
      return {
        label: "Submitted · 3/3",
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
      }
    case "checked_in":
      return {
        label: pct !== null ? `Checked in · ${pct}% done` : "Checked in",
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
      }
    case "check_in_missed":
      return {
        label: "Check-in missed",
        className:
          "border-orange-200 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
      }
    default:
      return { label: "", className: "border-border bg-muted text-muted-foreground" }
  }
}

function priorityStatusBadge(status: "done" | "partial" | "not_done" | null) {
  if (status === "done") {
    return (
      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-800">
        Done
      </Badge>
    )
  }
  if (status === "partial") {
    return (
      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">
        Partial
      </Badge>
    )
  }
  if (status === "not_done") {
    return (
      <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-800">
        Not done
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="text-muted-foreground">
      —
    </Badge>
  )
}

function quickStat(member: TeamMemberWithWeek): string {
  if (member.priorities.length === 0) return "No priorities this week"
  if (member.weekCompletionPct === null) return "Check-in not recorded yet"
  return `This week: ${member.weekCompletionPct}% done (weighted)`
}

export function TeamMemberCard({ member }: TeamMemberCardProps) {
  const [open, setOpen] = useState(false)
  const pill = statusPill(member)
  const sorted = member.priorities.slice().sort((a, b) => a.slot - b.slot)

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <button
          type="button"
          className="flex min-h-11 w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/40"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={
            open
              ? `Hide priorities for ${member.profile.full_name}`
              : `Show priorities for ${member.profile.full_name}`
          }
        >
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary",
            )}
            aria-hidden
          >
            {initials(member.profile.full_name)}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold break-words text-foreground">
                {member.profile.full_name}
              </p>
              <RoleBadge role={member.profile.role} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  pill.className,
                  pill.pulse && "animate-pulse",
                )}
              >
                {pill.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{quickStat(member)}</p>
          </div>
          <ChevronDown
            className={cn(
              "mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-200 ease-out",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-3 border-t border-border px-4 pb-4 pt-1">
              <p className="text-xs text-muted-foreground">
                View only — coaching notes coming soon.
              </p>
              {sorted.length === 0 ? (
                <p className="rounded-md border border-dashed border-border bg-muted/20 px-3 py-6 text-center text-sm text-muted-foreground">
                  No priorities submitted for this week.
                </p>
              ) : (
                sorted.map((p) => (
                  <PriorityBlock
                    key={p.id}
                    priority={p}
                    completion={member.completionsByPriorityId[p.id] ?? null}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function PriorityBlock({
  priority,
  completion,
}: {
  priority: Priority
  completion: Completion | null
}) {
  return (
    <div className="rounded-lg border border-border/80 bg-card/50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-medium">
            <span className="text-muted-foreground">{priority.slot}.</span>{" "}
            {priority.title}
          </p>
          {priority.description ? (
            <p className="whitespace-pre-line text-xs text-muted-foreground">
              {priority.description}
            </p>
          ) : null}
        </div>
        {priorityStatusBadge(completion?.status ?? null)}
      </div>
      {completion?.reason ? (
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Note:</span>{" "}
          {completion.reason}
        </p>
      ) : null}
    </div>
  )
}
