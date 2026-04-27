/**
 * Week boundaries aligned with frontend `src/lib/dates.ts` (company timezone).
 */

import { addDays, format, parseISO } from "date-fns"
import { formatInTimeZone, fromZonedTime } from "date-fns-tz"

export function getWeekStart(date: Date, timezone: string): string {
  const localDateStr = formatInTimeZone(date, timezone, "yyyy-MM-dd")
  const isoDow = Number(formatInTimeZone(date, timezone, "i"))
  const daysBackToMonday = isoDow - 1
  const localMidnightUtc = parseISO(`${localDateStr}T00:00:00Z`)
  const monday = addDays(localMidnightUtc, -daysBackToMonday)
  return format(monday, "yyyy-MM-dd")
}

export function getCurrentWeekStart(timezone: string): string {
  return getWeekStart(new Date(), timezone)
}

export function shiftWeekStart(weekStart: string, deltaWeeks: number): string {
  const d = parseISO(`${weekStart}T12:00:00Z`)
  return format(addDays(d, deltaWeeks * 7), "yyyy-MM-dd")
}

function zonedDateToUtc(
  isoDate: string,
  isoTime: string,
  timezone: string,
): Date {
  return fromZonedTime(`${isoDate}T${isoTime}`, timezone)
}

function addIsoDays(isoDate: string, days: number): string {
  const d = parseISO(`${isoDate}T00:00:00Z`)
  return format(addDays(d, days), "yyyy-MM-dd")
}

export function getSubmissionWindow(
  weekStart: string,
  timezone: string,
): { open: Date; close: Date } {
  return {
    open: zonedDateToUtc(weekStart, "00:00:00", timezone),
    close: zonedDateToUtc(addIsoDays(weekStart, 2), "23:59:59.999", timezone),
  }
}

export function getCheckinWindow(
  weekStart: string,
  timezone: string,
): { open: Date; close: Date } {
  return {
    open: zonedDateToUtc(addIsoDays(weekStart, 3), "00:00:00", timezone),
    close: zonedDateToUtc(addIsoDays(weekStart, 6), "23:59:59.999", timezone),
  }
}

/** ISO weekday 1 = Monday … 7 = Sunday; hour 0–23 in `timezone`. */
export function getLocalWeekdayAndHour(
  date: Date,
  timezone: string,
): { dow: number; hour: number } {
  return {
    dow: Number(formatInTimeZone(date, timezone, "i")),
    hour: Number(formatInTimeZone(date, timezone, "H")),
  }
}
