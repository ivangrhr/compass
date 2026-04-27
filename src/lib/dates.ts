/**
 * Compass week + window math.
 *
 * The product runs on a Mon→Sun work week defined in the **company's**
 * timezone (a row in `companies.timezone`). Two action windows live inside
 * that week, both also expressed in company-local time:
 *
 *   Submission: Mon 00:00:00 – Wed 23:59:59.999
 *   Check-in:   Thu 00:00:00 – Sun 23:59:59.999
 *
 * `week_start` is stored in Postgres as a date (no time / no zone) — it is
 * the YYYY-MM-DD of the Monday of the week, **as observed in the company's
 * timezone**. So a user in Sofia and a user in Los Angeles in the same
 * company will agree on the same `week_start` value because we always
 * compute it relative to `company.timezone`.
 *
 * IMPORTANT: never use raw `new Date()` arithmetic for any of this. We
 * route every conversion through `formatInTimeZone` / `fromZonedTime` from
 * date-fns-tz so we don't accidentally apply the developer's local zone.
 */

import {
  addDays,
  differenceInCalendarDays,
  differenceInHours,
  differenceInMinutes,
  format,
  isAfter,
  isBefore,
  parseISO,
} from "date-fns"
import { formatInTimeZone, fromZonedTime } from "date-fns-tz"

export type WeekState =
  | "SUBMISSION_OPEN"
  | "SUBMISSION_OPEN_EDITING"
  | "SUBMISSION_CLOSED_NO_DATA"
  | "SUBMISSION_LOCKED"
  | "CHECKIN_OPEN"
  | "CHECKIN_LOCKED"
  | "CHECKIN_MISSED"

export interface DateWindow {
  open: Date
  close: Date
}

/**
 * Returns the Monday of the week containing `date`, computed in the given
 * timezone, as an ISO date string `YYYY-MM-DD`.
 *
 * Algorithm: ask Intl what day-of-week and YYYY-MM-DD the input falls on
 * **in the target timezone**, then walk back to Monday using calendar-day
 * math on that already-zoned date string. Doing it this way avoids the
 * classic bug where you subtract 24h from a Date and silently cross a DST
 * boundary into the wrong calendar day.
 */
export function getWeekStart(date: Date, timezone: string): string {
  // E.g. "2026-04-26" — the calendar date the user sees in `timezone`.
  const localDateStr = formatInTimeZone(date, timezone, "yyyy-MM-dd")
  // 1 (Mon) … 7 (Sun)
  const isoDow = Number(formatInTimeZone(date, timezone, "i"))
  const daysBackToMonday = isoDow - 1

  // Parse the local date as a *plain* date (UTC midnight), then subtract
  // the day count. `addDays` is calendar-safe, so this is the right tool
  // even when DST happens mid-week.
  const localMidnightUtc = parseISO(`${localDateStr}T00:00:00Z`)
  const monday = addDays(localMidnightUtc, -daysBackToMonday)
  return format(monday, "yyyy-MM-dd")
}

/** Convenience for "today's week_start in the company's timezone." */
export function getCurrentWeekStart(timezone: string): string {
  return getWeekStart(new Date(), timezone)
}

/**
 * Moves a `week_start` Monday by `deltaWeeks` ISO weeks (±7 days per step).
 * Anchors at UTC noon before adding calendar days so DST does not shift the
 * calendar Monday string.
 */
export function shiftWeekStart(weekStart: string, deltaWeeks: number): string {
  const d = parseISO(`${weekStart}T12:00:00Z`)
  return format(addDays(d, deltaWeeks * 7), "yyyy-MM-dd")
}

/**
 * Maps a `week_start` (Monday, company-local) to the UTC instants for
 * Mon 00:00:00 and Sun 23:59:59.999, both interpreted in `timezone`.
 * Useful for SQL range filters: `created_at >= start AND created_at < end+1ms`.
 */
export function getWeekDateRange(
  weekStart: string,
  timezone: string,
): DateWindow {
  return {
    open: zonedDateToUtc(weekStart, "00:00:00", timezone),
    close: zonedDateToUtc(addIsoDays(weekStart, 6), "23:59:59.999", timezone),
  }
}

/** Mon 00:00:00 → Wed 23:59:59.999, in company tz, returned as UTC. */
export function getSubmissionWindow(
  weekStart: string,
  timezone: string,
): DateWindow {
  return {
    open: zonedDateToUtc(weekStart, "00:00:00", timezone),
    close: zonedDateToUtc(addIsoDays(weekStart, 2), "23:59:59.999", timezone),
  }
}

/** Thu 00:00:00 → Sun 23:59:59.999, in company tz, returned as UTC. */
export function getCheckinWindow(
  weekStart: string,
  timezone: string,
): DateWindow {
  return {
    open: zonedDateToUtc(addIsoDays(weekStart, 3), "00:00:00", timezone),
    close: zonedDateToUtc(addIsoDays(weekStart, 6), "23:59:59.999", timezone),
  }
}

/**
 * State machine. `now` is injectable so tests / dashboards can ask "what
 * state would this week be in at time T?" without monkey-patching Date.
 */
export function getWeekState(
  weekStart: string,
  timezone: string,
  hasPriorities: boolean,
  hasCompletions: boolean,
  now: Date = new Date(),
): WeekState {
  const submission = getSubmissionWindow(weekStart, timezone)
  const checkin = getCheckinWindow(weekStart, timezone)

  if (!isAfter(now, submission.close)) {
    // Within or before the submission window. (We don't model "before the
    // week starts" as a separate state — UI never asks about future weeks.)
    return hasPriorities ? "SUBMISSION_OPEN_EDITING" : "SUBMISSION_OPEN"
  }

  // Submission closed.
  if (!hasPriorities) return "SUBMISSION_CLOSED_NO_DATA"

  if (isBefore(now, checkin.open)) {
    // Wed 23:59:59 → Thu 00:00 gap. Has priorities, can't act yet.
    return "SUBMISSION_LOCKED"
  }

  if (!isAfter(now, checkin.close)) {
    return "CHECKIN_OPEN"
  }

  // Past the check-in window.
  return hasCompletions ? "CHECKIN_LOCKED" : "CHECKIN_MISSED"
}

/**
 * Pretty range like `Apr 21 — Apr 27, 2026`. Year is always shown so we
 * never confuse two weeks across year boundaries.
 */
export function formatWeekRange(weekStart: string, timezone: string): string {
  const sundayIso = addIsoDays(weekStart, 6)
  // Format both anchored at noon UTC to dodge any DST edge cases that
  // could nudge them into the previous/next day in `timezone`.
  const mondayDate = parseISO(`${weekStart}T12:00:00Z`)
  const sundayDate = parseISO(`${sundayIso}T12:00:00Z`)
  const left = formatInTimeZone(mondayDate, timezone, "MMM d")
  const right = formatInTimeZone(sundayDate, timezone, "MMM d, yyyy")
  return `${left} — ${right}`
}

/**
 * Human countdown to a future instant, e.g. "in 2 days" / "in 4 hours" /
 * "in 12 minutes". Returns "now" when the target is within a minute, and
 * "passed" once we're past it (caller can decide whether to display).
 */
export function formatRelativeTimeUntil(
  target: Date,
  now: Date = new Date(),
): string {
  if (!isAfter(target, now)) return "passed"
  const days = differenceInCalendarDays(target, now)
  if (days >= 1) return `in ${days} day${days === 1 ? "" : "s"}`
  const hours = differenceInHours(target, now)
  if (hours >= 1) return `in ${hours} hour${hours === 1 ? "" : "s"}`
  const minutes = differenceInMinutes(target, now)
  if (minutes >= 1) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`
  return "in under a minute"
}

// ---------- internals ----------

/**
 * Builds a UTC Date for "this YYYY-MM-DD at HH:mm:ss in `timezone`".
 * `fromZonedTime` is the inverse of `toZonedTime`: it takes a wall-clock
 * timestamp the user sees in `timezone` and returns the matching UTC
 * instant.
 */
function zonedDateToUtc(
  isoDate: string,
  isoTime: string,
  timezone: string,
): Date {
  // date-fns-tz parses this string as wall-clock in `timezone`.
  return fromZonedTime(`${isoDate}T${isoTime}`, timezone)
}

/** YYYY-MM-DD + N calendar days → YYYY-MM-DD. Always UTC-anchored. */
function addIsoDays(isoDate: string, days: number): string {
  const d = parseISO(`${isoDate}T00:00:00Z`)
  return format(addDays(d, days), "yyyy-MM-dd")
}
