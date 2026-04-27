import { cn } from "@/lib/utils"
import type { StreakSquareWeek } from "@/lib/historyTrends"

function statusLabel(kind: StreakSquareWeek["kind"]): string {
  if (kind === "full") return "Checked in fully"
  if (kind === "submitted") return "Submitted"
  return "No submission"
}

interface StreakWeekStripProps {
  weeks: StreakSquareWeek[]
  className?: string
}

/**
 * Last N weeks as small squares (oldest → newest, left → right).
 */
export function StreakWeekStrip({ weeks, className }: StreakWeekStripProps) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      role="list"
      aria-label="Last weeks activity"
    >
      {weeks.map((w) => (
        <span
          key={w.weekStart}
          role="listitem"
          title={`Week of ${w.weekStart} (${w.label}) — ${statusLabel(w.kind)}`}
          className={cn(
            "inline-block size-[11px] min-h-[11px] min-w-[11px] rounded-sm border sm:size-3",
            w.kind === "full" &&
              "border-emerald-600/40 bg-emerald-500 dark:border-emerald-500/50",
            w.kind === "submitted" &&
              "border-amber-500/50 bg-amber-400 dark:border-amber-500/60",
            w.kind === "empty" && "border-border bg-muted",
          )}
        />
      ))}
    </div>
  )
}
