import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { WeekHistoryItem, HistoryWeekState } from "@/hooks/useHistory"
import type { Priority } from "@/types/database"

interface HistoryWeekCardProps {
  item: WeekHistoryItem
  /** When true, hide chevron + expand; show “Go to This Week” instead. */
  isCurrentWeek?: boolean
  /** Required when `isCurrentWeek` — navigates client-side to `/this-week`. */
  onGoToThisWeek?: () => void
}

const STATE_BADGE: Record<
  HistoryWeekState,
  { label: string; className: string }
> = {
  complete: {
    label: "Complete",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  },
  submitted_only: {
    label: "Submitted only",
    className:
      "border-amber-200 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
  },
  no_submission: {
    label: "No submission",
    className: "border-border bg-muted text-muted-foreground",
  },
  in_progress: {
    label: "In progress",
    className:
      "border-primary/30 bg-primary/5 text-primary dark:bg-primary/15 dark:text-primary",
  },
}

function statusBadge(status: "done" | "partial" | "not_done" | null) {
  if (status === "done") {
    return (
      <Badge
        variant="outline"
        className="border-emerald-200 bg-emerald-50 text-emerald-800"
      >
        Done
      </Badge>
    )
  }
  if (status === "partial") {
    return (
      <Badge
        variant="outline"
        className="border-amber-200 bg-amber-50 text-amber-900"
      >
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

function summaryLine(item: WeekHistoryItem): string {
  const n = item.priorities.length
  if (n === 0) return "No priorities submitted"
  const { done, partial, notDone } = item.completionStats
  const parts = [`${n}/3 priorities`]
  if (done + partial + notDone > 0) {
    const bits: string[] = []
    if (done) bits.push(`${done} done`)
    if (partial) bits.push(`${partial} partial`)
    if (notDone) bits.push(`${notDone} not done`)
    parts.push(bits.join(", "))
  }
  return parts.join(" · ")
}

export function HistoryWeekCard({
  item,
  isCurrentWeek = false,
  onGoToThisWeek,
}: HistoryWeekCardProps) {
  const [open, setOpen] = useState(false)
  const badge = STATE_BADGE[item.state]

  const sorted = item.priorities.slice().sort((a, b) => a.slot - b.slot)

  const headerRow = (
    <>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-semibold text-foreground break-words">
            {item.weekRange}
          </p>
          <Badge variant="outline" className={cn("text-xs", badge.className)}>
            {badge.label}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{summaryLine(item)}</p>
      </div>
      {!isCurrentWeek ? (
        <ChevronDown
          className={cn(
            "mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden
        />
      ) : null}
    </>
  )

  const headerClass = cn(
    "flex w-full min-h-11 items-start gap-3 px-4 py-4 text-left",
    !isCurrentWeek && "transition-colors hover:bg-muted/40",
    isCurrentWeek && "hover:bg-transparent",
  )

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        {isCurrentWeek ? (
          <div className={cn(headerClass, "cursor-default")} role="presentation">
            {headerRow}
          </div>
        ) : (
          <button
            type="button"
            className={headerClass}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={
              open
                ? `Hide details for week ${item.weekRange}`
                : `Show details for week ${item.weekRange}`
            }
          >
            {headerRow}
          </button>
        )}

        {isCurrentWeek ? (
          <div className="border-t border-border px-4 pb-4">
            <Button
              type="button"
              className="mt-2 w-full min-h-11 sm:w-auto"
              onClick={onGoToThisWeek}
            >
              Go to This Week
            </Button>
          </div>
        ) : (
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-200 ease-out",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="space-y-3 border-t border-border px-4 pb-4 pt-1">
                {sorted.map((p) => (
                  <PriorityReadRow
                    key={p.id}
                    priority={p}
                    completion={item.completionsByPriorityId[p.id] ?? null}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function PriorityReadRow({
  priority,
  completion,
}: {
  priority: Priority
  completion: { status: "done" | "partial" | "not_done"; reason: string | null } | null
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
        {statusBadge(completion?.status ?? null)}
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
