import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { formatRelativeTimeUntil, type WeekState } from "@/lib/dates"

interface ThisWeekStatePillProps {
  state: WeekState
  /** Submission window close (UTC). Used for the live countdown when state is SUBMISSION_OPEN*. */
  submissionClose: Date
  /** Check-in window close (UTC). Used for the countdown when state is CHECKIN_OPEN. */
  checkinClose: Date
}

interface PillStyle {
  /** Tailwind class string for the pill chrome. */
  className: string
  /** Aria-friendly status descriptor announced to screen readers. */
  label: string
}

const STATIC_STYLES: Partial<Record<WeekState, PillStyle>> = {
  SUBMISSION_CLOSED_NO_DATA: {
    className: "bg-muted text-muted-foreground border border-border",
    label: "Submission closed",
  },
  SUBMISSION_LOCKED: {
    className: "bg-muted text-muted-foreground border border-border",
    label: "Submitted · check-in opens Thursday",
  },
  CHECKIN_LOCKED: {
    className: "bg-muted text-muted-foreground border border-border",
    label: "Week complete",
  },
  CHECKIN_MISSED: {
    className:
      "bg-orange-50 text-orange-800 border border-orange-200 dark:bg-orange-950/30 dark:text-orange-200",
    label: "Check-in missed",
  },
}

const SUBMISSION_OPEN_CLASS =
  "bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-200"

const CHECKIN_OPEN_CLASS =
  "bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-200"

/**
 * Live status pill at the top-right of the /this-week page. For
 * countdown-driven states we re-render every minute so "in 4 hours"
 * eventually rolls over to "in 3 hours" without a page refresh.
 */
export function ThisWeekStatePill({
  state,
  submissionClose,
  checkinClose,
}: ThisWeekStatePillProps) {
  // Tick every 30s so the relative-time string stays fresh.
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  let pill: PillStyle

  if (state === "SUBMISSION_OPEN") {
    pill = {
      className: SUBMISSION_OPEN_CLASS,
      label: `Submission open · closes ${formatRelativeTimeUntil(submissionClose)}`,
    }
  } else if (state === "SUBMISSION_OPEN_EDITING") {
    pill = {
      className: SUBMISSION_OPEN_CLASS,
      label: `Submission open · you’ve submitted (closes ${formatRelativeTimeUntil(submissionClose)})`,
    }
  } else if (state === "CHECKIN_OPEN") {
    pill = {
      className: CHECKIN_OPEN_CLASS,
      label: `Check-in open · closes ${formatRelativeTimeUntil(checkinClose)}`,
    }
  } else {
    const fallback = STATIC_STYLES[state]
    if (!fallback) return null
    pill = fallback
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 rounded-full px-3 py-1.5 text-left text-xs font-medium leading-snug",
        pill.className,
      )}
    >
      <Dot state={state} />
      {pill.label}
    </span>
  )
}

function Dot({ state }: { state: WeekState }) {
  const color =
    state === "SUBMISSION_OPEN" || state === "SUBMISSION_OPEN_EDITING"
      ? "bg-emerald-500"
      : state === "CHECKIN_OPEN"
      ? "bg-amber-500"
      : state === "CHECKIN_MISSED"
      ? "bg-orange-500"
      : "bg-muted-foreground/60"
  return (
    <span
      aria-hidden
      className={cn("h-1.5 w-1.5 rounded-full", color)}
    />
  )
}
