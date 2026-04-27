import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { TeamMemberCard } from "@/components/TeamMemberCard"
import { RoleBadge } from "@/components/RoleBadge"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { ManagerGroup } from "@/hooks/useCompanyOverview"
import type { TeamMemberWithWeek } from "@/lib/teamMemberWeek"

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function miniStatusPill(member: TeamMemberWithWeek): {
  label: string
  className: string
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
      }
    case "partial_submission":
      return {
        label: `${n}/3`,
        className: "border-amber-200 bg-amber-50 text-amber-900",
      }
    case "fully_submitted":
      return { label: "3/3", className: "border-emerald-200 bg-emerald-50 text-emerald-800" }
    case "checked_in":
      return {
        label: pct !== null ? `${pct}%` : "In",
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
      }
    case "check_in_missed":
      return {
        label: "Missed",
        className:
          "border-orange-200 bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-100",
      }
    default:
      return { label: "", className: "border-border bg-muted text-muted-foreground" }
  }
}

interface ManagerGroupCardProps {
  group: ManagerGroup
}

export function ManagerGroupCard({ group }: ManagerGroupCardProps) {
  const [open, setOpen] = useState(false)
  const { manager, reports, teamSubmissionNumerator, teamSubmissionDenominator } =
    group
  const ceo = manager.role === "ceo"

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-3 pb-3">
        <button
          type="button"
          className="flex min-h-11 w-full items-start gap-3 text-left"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={
            open
              ? `Hide team for ${manager.full_name}`
              : `Show team for ${manager.full_name}`
          }
        >
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary",
            )}
            aria-hidden
          >
            {initials(manager.full_name)}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold break-words text-foreground">
                {manager.full_name}
              </p>
              <RoleBadge
                role={manager.role}
                className={
                  ceo
                    ? "font-semibold ring-2 ring-indigo-400/50 ring-offset-1 ring-offset-background"
                    : undefined
                }
              />
            </div>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">This week:</span>{" "}
                {teamSubmissionNumerator}/{teamSubmissionDenominator} submitted
              </span>
              <span>
                <span className="font-medium text-foreground">Last week done:</span>{" "}
                {group.teamCompletionLastWeekPct}%
              </span>
            </div>
            {!open && reports.length > 0 ? (
              <ul className="flex flex-col gap-1.5 border-t border-border/60 pt-2">
                {reports.map((m) => {
                  const pill = miniStatusPill(m)
                  return (
                    <li
                      key={m.profile.id}
                      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
                    >
                      <span className="font-medium text-foreground">{m.profile.full_name}</span>
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] font-medium", pill.className)}
                      >
                        {pill.label}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
          <ChevronDown
            className={cn(
              "mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </CardHeader>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <CardContent className="space-y-3 border-t border-border pt-0 pb-4">
            {reports.map((m) => (
              <TeamMemberCard key={m.profile.id} member={m} />
            ))}
          </CardContent>
        </div>
      </div>
    </Card>
  )
}
