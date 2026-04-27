import { Hono } from "hono"
import { getAuthProfile } from "../lib/authUser"
import { getWeekStart } from "../lib/dates"
import { checkinLastChance } from "../lib/email-templates/checkinLastChance"
import { checkinReminder } from "../lib/email-templates/checkinReminder"
import { submitLastChance } from "../lib/email-templates/submitLastChance"
import { submitReminder } from "../lib/email-templates/submitReminder"
import {
  getProfilesNeedingCheckinLastChance,
  getProfilesNeedingCheckinReminder,
  getProfilesNeedingSubmitLastChance,
  getProfilesNeedingSubmitReminder,
  type ReminderType,
} from "../lib/reminders"
import { appBaseUrl, fromAddress } from "../lib/reminderEnv"
import { insertReminderLogRaw, renderForTest } from "../lib/reminderTestSend"
import { getSupabaseAdmin } from "../lib/supabase"
import { sendEmail } from "../lib/resend"
import type { CompassBindings } from "../types/env"

const TYPES: ReminderType[] = [
  "submit",
  "submit_last_chance",
  "checkin",
  "checkin_last_chance",
]

function parseType(raw: string): ReminderType | null {
  return TYPES.includes(raw as ReminderType) ? (raw as ReminderType) : null
}

function parseNowParam(raw: string | undefined): Date {
  if (!raw?.trim()) return new Date()
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

export const adminReminderRoutes = new Hono<{ Bindings: CompassBindings }>()

/** Dry-run: who would receive each reminder at `?now=` (ISO). Requires JWT. */
adminReminderRoutes.get("/admin/reminder-preview", async (c) => {
  const admin = getSupabaseAdmin(c.env)
  const auth = await getAuthProfile(admin, c.req.header("Authorization"))
  if (!auth) return c.json({ message: "Unauthorized" }, 401)

  const now = parseNowParam(c.req.query("now"))

  try {
    const [submit, submit_last_chance, checkin, checkin_last_chance] =
      await Promise.all([
        getProfilesNeedingSubmitReminder(admin, now),
        getProfilesNeedingSubmitLastChance(admin, now),
        getProfilesNeedingCheckinReminder(admin, now),
        getProfilesNeedingCheckinLastChance(admin, now),
      ])

    return c.json({
      now: now.toISOString(),
      submit: submit.map(summarize),
      submit_last_chance: submit_last_chance.map(summarize),
      checkin: checkin.map(summarize),
      checkin_last_chance: checkin_last_chance.map(summarize),
    })
  } catch (e) {
    console.error("[admin/reminder-preview]", e)
    return c.json(
      { message: e instanceof Error ? e.message : "Preview failed" },
      500,
    )
  }
})

function summarize(c: {
  profileId: string
  email: string
  fullName: string
  timezone: string
  weekStart: string
}) {
  return {
    profile_id: c.profileId,
    email: c.email,
    full_name: c.fullName,
    timezone: c.timezone,
    week_start: c.weekStart,
  }
}

/** Sends one test email to the authenticated user. Respects `reminder_log` unless `?force=1`. */
adminReminderRoutes.post("/admin/test-reminder/:type", async (c) => {
  const type = parseType(c.req.param("type"))
  if (!type) {
    return c.json({ message: `Invalid type. Use one of: ${TYPES.join(", ")}` }, 400)
  }

  const admin = getSupabaseAdmin(c.env)
  const auth = await getAuthProfile(admin, c.req.header("Authorization"))
  if (!auth) return c.json({ message: "Unauthorized" }, 401)

  const now = parseNowParam(c.req.query("now"))
  const force = c.req.query("force") === "1" || c.req.query("force") === "true"

  const { data: company, error: cErr } = await admin
    .from("companies")
    .select("timezone")
    .eq("id", auth.companyId)
    .maybeSingle()

  if (cErr || !company?.timezone) {
    return c.json({ message: "Company timezone not found" }, 400)
  }

  const weekStart = getWeekStart(now, company.timezone)
  const from = fromAddress(c.env)
  const base = appBaseUrl(c.env)

  if (!force) {
    const { data: existing } = await admin
      .from("reminder_log")
      .select("id")
      .eq("profile_id", auth.userId)
      .eq("reminder_type", type)
      .eq("week_start", weekStart)
      .maybeSingle()

    if (existing) {
      return c.json({
        skipped: true,
        reason: "already_sent_for_week",
        profile_id: auth.userId,
        reminder_type: type,
        week_start: weekStart,
      })
    }
  }

  const { subject, html } = renderForTest(type, {
    full_name: auth.fullName,
    email: auth.email,
    weekStart,
    appBaseUrl: base,
  })

  const result = await sendEmail(c.env, {
    to: auth.email,
    subject: `[Test] ${subject}`,
    html,
    from,
  })

  if (!result.ok) {
    return c.json(
      { message: result.error, status: result.status },
      502,
    )
  }

  if (!force) {
    const ok = await insertReminderLogRaw(admin, auth.userId, type, weekStart)
    if (!ok) {
      return c.json({ message: "Email sent but reminder_log insert failed" }, 500)
    }
  }

  return c.json({
    sent: true,
    reminder_type: type,
    week_start: weekStart,
    to: auth.email,
    force,
  })
})
