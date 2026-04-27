import type { SupabaseClient } from "@supabase/supabase-js"
import {
  getCheckinWindow,
  getLocalWeekdayAndHour,
  getSubmissionWindow,
  getWeekStart,
} from "./dates"

export type ReminderType =
  | "submit"
  | "submit_last_chance"
  | "checkin"
  | "checkin_last_chance"

export interface ReminderCandidate {
  profileId: string
  email: string
  fullName: string
  companyId: string
  timezone: string
  weekStart: string
}

async function loadCompaniesAndProfiles(
  admin: SupabaseClient,
): Promise<{
  tzByCompany: Map<string, string>
  profiles: {
    id: string
    email: string
    full_name: string
    company_id: string
    email_reminders_enabled: boolean
  }[]
}> {
  const [{ data: companies, error: cErr }, { data: profiles, error: pErr }] =
    await Promise.all([
      admin.from("companies").select("id, timezone"),
      admin
        .from("profiles")
        .select("id, email, full_name, company_id, email_reminders_enabled")
        .eq("email_reminders_enabled", true),
    ])

  if (cErr) throw cErr
  if (pErr) throw pErr

  const tzByCompany = new Map<string, string>()
  for (const c of companies ?? []) {
    if (c.timezone) tzByCompany.set(c.id, c.timezone)
  }

  return {
    tzByCompany,
    profiles: (profiles ?? []).filter((p) => tzByCompany.has(p.company_id)),
  }
}

async function usersWithPriorities(
  admin: SupabaseClient,
  entries: { userId: string; weekStart: string }[],
): Promise<Set<string>> {
  if (entries.length === 0) return new Set()
  const userIds = [...new Set(entries.map((e) => e.userId))]
  const weekStarts = [...new Set(entries.map((e) => e.weekStart))]
  const { data, error } = await admin
    .from("priorities")
    .select("user_id, week_start")
    .in("user_id", userIds)
    .in("week_start", weekStarts)

  if (error) throw error

  const key = (u: string, w: string) => `${u}:${w}`
  const hit = new Set<string>()
  for (const row of data ?? []) {
    hit.add(key(row.user_id, row.week_start))
  }
  return hit
}

/** Users with ≥1 priority that week but at least one priority still missing a completion row. */
async function usersNeedingCheckin(
  admin: SupabaseClient,
  entries: { userId: string; weekStart: string }[],
): Promise<Set<string>> {
  if (entries.length === 0) return new Set()
  const userIds = [...new Set(entries.map((e) => e.userId))]
  const weekStarts = [...new Set(entries.map((e) => e.weekStart))]
  const { data, error } = await admin
    .from("priorities")
    .select("user_id, week_start, completions(priority_id)")
    .in("user_id", userIds)
    .in("week_start", weekStarts)

  if (error) throw error

  type Row = {
    user_id: string
    week_start: string
    completions: { priority_id: string } | { priority_id: string }[] | null
  }

  const byUserWeek = new Map<string, Row[]>()
  for (const row of (data ?? []) as Row[]) {
    const k = `${row.user_id}:${row.week_start}`
    if (!byUserWeek.has(k)) byUserWeek.set(k, [])
    byUserWeek.get(k)!.push(row)
  }

  const key = (u: string, w: string) => `${u}:${w}`
  const need = new Set<string>()
  for (const e of entries) {
    const k = key(e.userId, e.weekStart)
    const rows = byUserWeek.get(k) ?? []
    if (rows.length === 0) continue
    let incomplete = false
    for (const r of rows) {
      const c = r.completions
      const has =
        Array.isArray(c) ? c.length > 0 : c !== null && typeof c === "object"
      if (!has) {
        incomplete = true
        break
      }
    }
    if (incomplete) need.add(k)
  }
  return need
}

function toCandidate(
  p: { id: string; email: string; full_name: string; company_id: string },
  timezone: string,
  weekStart: string,
): ReminderCandidate {
  return {
    profileId: p.id,
    email: p.email,
    fullName: p.full_name,
    companyId: p.company_id,
    timezone,
    weekStart,
  }
}

/** Monday 8–10am company-local; no priorities yet for current week; submission window still open. */
export async function getProfilesNeedingSubmitReminder(
  admin: SupabaseClient,
  now: Date,
): Promise<ReminderCandidate[]> {
  const { tzByCompany, profiles } = await loadCompaniesAndProfiles(admin)
  const narrowed: { p: (typeof profiles)[0]; tz: string; weekStart: string }[] =
    []

  for (const p of profiles) {
    const tz = tzByCompany.get(p.company_id)
    if (!tz) continue
    const { dow, hour } = getLocalWeekdayAndHour(now, tz)
    if (dow !== 1 || hour < 8 || hour >= 10) continue
    const weekStart = getWeekStart(now, tz)
    const sub = getSubmissionWindow(weekStart, tz)
    if (now > sub.close) continue
    narrowed.push({ p, tz, weekStart })
  }

  if (narrowed.length === 0) return []
  const entries = narrowed.map((n) => ({ userId: n.p.id, weekStart: n.weekStart }))
  const withPri = await usersWithPriorities(admin, entries)
  const k = (uid: string, ws: string) => `${uid}:${ws}`
  return narrowed
    .filter((n) => !withPri.has(k(n.p.id, n.weekStart)))
    .map((n) => toCandidate(n.p, n.tz, n.weekStart))
}

/** Wednesday 4–6pm company-local; still no priorities; submission window still open. */
export async function getProfilesNeedingSubmitLastChance(
  admin: SupabaseClient,
  now: Date,
): Promise<ReminderCandidate[]> {
  const { tzByCompany, profiles } = await loadCompaniesAndProfiles(admin)
  const narrowed: { p: (typeof profiles)[0]; tz: string; weekStart: string }[] =
    []

  for (const p of profiles) {
    const tz = tzByCompany.get(p.company_id)
    if (!tz) continue
    const { dow, hour } = getLocalWeekdayAndHour(now, tz)
    if (dow !== 3 || hour < 16 || hour >= 18) continue
    const weekStart = getWeekStart(now, tz)
    const sub = getSubmissionWindow(weekStart, tz)
    if (now > sub.close) continue
    narrowed.push({ p, tz, weekStart })
  }

  if (narrowed.length === 0) return []
  const entries = narrowed.map((n) => ({ userId: n.p.id, weekStart: n.weekStart }))
  const withPri = await usersWithPriorities(admin, entries)
  const k = (uid: string, ws: string) => `${uid}:${ws}`
  return narrowed
    .filter((n) => !withPri.has(k(n.p.id, n.weekStart)))
    .map((n) => toCandidate(n.p, n.tz, n.weekStart))
}

/** Friday 8–10am company-local; has priorities but check-in incomplete; check-in window open. */
export async function getProfilesNeedingCheckinReminder(
  admin: SupabaseClient,
  now: Date,
): Promise<ReminderCandidate[]> {
  const { tzByCompany, profiles } = await loadCompaniesAndProfiles(admin)
  const narrowed: { p: (typeof profiles)[0]; tz: string; weekStart: string }[] =
    []

  for (const p of profiles) {
    const tz = tzByCompany.get(p.company_id)
    if (!tz) continue
    const { dow, hour } = getLocalWeekdayAndHour(now, tz)
    if (dow !== 5 || hour < 8 || hour >= 10) continue
    const weekStart = getWeekStart(now, tz)
    const chk = getCheckinWindow(weekStart, tz)
    if (now < chk.open || now > chk.close) continue
    narrowed.push({ p, tz, weekStart })
  }

  if (narrowed.length === 0) return []
  const entries = narrowed.map((n) => ({ userId: n.p.id, weekStart: n.weekStart }))
  const withPri = await usersWithPriorities(admin, entries)
  const needChk = await usersNeedingCheckin(admin, entries)
  const k = (uid: string, ws: string) => `${uid}:${ws}`
  return narrowed
    .filter((n) => withPri.has(k(n.p.id, n.weekStart)) && needChk.has(k(n.p.id, n.weekStart)))
    .map((n) => toCandidate(n.p, n.tz, n.weekStart))
}

/** Sunday 4–6pm company-local; check-in incomplete; check-in window still open. */
export async function getProfilesNeedingCheckinLastChance(
  admin: SupabaseClient,
  now: Date,
): Promise<ReminderCandidate[]> {
  const { tzByCompany, profiles } = await loadCompaniesAndProfiles(admin)
  const narrowed: { p: (typeof profiles)[0]; tz: string; weekStart: string }[] =
    []

  for (const p of profiles) {
    const tz = tzByCompany.get(p.company_id)
    if (!tz) continue
    const { dow, hour } = getLocalWeekdayAndHour(now, tz)
    if (dow !== 7 || hour < 16 || hour >= 18) continue
    const weekStart = getWeekStart(now, tz)
    const chk = getCheckinWindow(weekStart, tz)
    if (now < chk.open || now > chk.close) continue
    narrowed.push({ p, tz, weekStart })
  }

  if (narrowed.length === 0) return []
  const entries = narrowed.map((n) => ({ userId: n.p.id, weekStart: n.weekStart }))
  const withPri = await usersWithPriorities(admin, entries)
  const needChk = await usersNeedingCheckin(admin, entries)
  const k = (uid: string, ws: string) => `${uid}:${ws}`
  return narrowed
    .filter((n) => withPri.has(k(n.p.id, n.weekStart)) && needChk.has(k(n.p.id, n.weekStart)))
    .map((n) => toCandidate(n.p, n.tz, n.weekStart))
}
