import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatWeekRange, shiftWeekStart } from "@/lib/dates"
import { cn } from "@/lib/utils"

interface WeekSelectorProps {
  timezone: string
  selectedWeekStart: string
  currentWeekStart: string
  onChange: (weekStart: string) => void
  className?: string
}

/**
 * Browse ISO weeks (Monday anchors) up to the current company week.
 */
export function WeekSelector({
  timezone,
  selectedWeekStart,
  currentWeekStart,
  onChange,
  className,
}: WeekSelectorProps) {
  const canGoPrev = true
  const nextMonday = shiftWeekStart(selectedWeekStart, 1)
  const canGoNext = nextMonday <= currentWeekStart

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card px-1 py-1 shadow-sm",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-11 w-11 min-h-[44px] min-w-[44px] shrink-0"
        disabled={!canGoPrev}
        aria-label="Previous week"
        onClick={() => onChange(shiftWeekStart(selectedWeekStart, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <p className="min-w-0 flex-1 px-1 py-2 text-center text-sm font-medium break-words text-balance tabular-nums sm:min-w-[10rem] sm:px-2">
        {formatWeekRange(selectedWeekStart, timezone)}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-11 w-11 min-h-[44px] min-w-[44px] shrink-0"
        disabled={!canGoNext}
        aria-label="Next week"
        onClick={() => onChange(nextMonday)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )
}
