import type { SupabaseClient } from "@supabase/supabase-js"
import { checkinLastChance } from "./email-templates/checkinLastChance"
import { checkinReminder } from "./email-templates/checkinReminder"
import { submitLastChance } from "./email-templates/submitLastChance"
import { submitReminder } from "./email-templates/submitReminder"
import { getSupabaseAdmin } from "./supabase"
import {
  getProfilesNeedingCheckinLastChance,
  getProfilesNeedingCheckinReminder,
  getProfilesNeedingSubmitLastChance,
  getProfilesNeedingSubmitReminder,
  type ReminderCandidate,
  type ReminderType,
} from "./reminders"
import { appBaseUrl, fromAddress } from "./reminderEnv"
import { sendEmail } from "./resend"
import type { CompassBindings } from "../types/env"

function renderForType(
  type: ReminderType,
  c: ReminderCandidate,
  base: string,
): { subject: string; html: string } {
  const profile = { full_name: c.fullName, email: c.email }
  switch (type) {
    case "submit":
      return submitReminder(profile, c.weekStart, base)
    case "submit_last_chance":
      return submitLastChance(profile, c.weekStart, base)
    case "checkin":
      return checkinReminder(profile, c.weekStart, base)
    case "checkin_last_chance":
      return checkinLastChance(profile, c.weekStart, base)
  }
}

async function alreadyLogged(
  admin: SupabaseClient,
  profileId: string,
  type: ReminderType,
  weekStart: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("reminder_log")
    .select("id")
    .eq("profile_id", profileId)
    .eq("reminder_type", type)
    .eq("week_start", weekStart)
    .maybeSingle()

  if (error) {
    console.error("[reminder] reminder_log select error", error.message)
    return true
  }
  return !!data
}

async function insertLog(
  admin: SupabaseClient,
  profileId: string,
  type: ReminderType,
  weekStart: string,
): Promise<boolean> {
  const { error } = await admin.from("reminder_log").insert({
    profile_id: profileId,
    reminder_type: type,
    week_start: weekStart,
  })
  if (error) {
    if (error.code === "23505" || error.message.includes("duplicate")) {
      return false
    }
    console.error("[reminder] reminder_log insert error", error.message)
    return false
  }
  return true
}

async function processBatch(
  env: CompassBindings,
  admin: SupabaseClient,
  type: ReminderType,
  candidates: ReminderCandidate[],
): Promise<void> {
  const base = appBaseUrl(env)
  const from = fromAddress(env)

  for (const c of candidates) {
    try {
      if (await alreadyLogged(admin, c.profileId, type, c.weekStart)) {
        continue
      }
      const { subject, html } = renderForType(type, c, base)
      const result = await sendEmail(env, {
        to: c.email,
        subject,
        html,
        from,
      })
      if (!result.ok) {
        console.error(
          `[reminder] send failed type=${type} to=${c.email}`,
          result.error,
        )
        continue
      }
      const inserted = await insertLog(admin, c.profileId, type, c.weekStart)
      if (inserted) {
        console.log(`[reminder] sent type=${type} to=${c.email} week=${c.weekStart}`)
      }
    } catch (e) {
      console.error(`[reminder] unexpected error type=${type} profile=${c.profileId}`, e)
    }
  }
}

export async function runScheduledReminders(
  env: CompassBindings,
  now: Date = new Date(),
): Promise<void> {
  const admin = getSupabaseAdmin(env)

  const batches: { type: ReminderType; list: ReminderCandidate[] }[] = []

  try {
    batches.push({
      type: "submit",
      list: await getProfilesNeedingSubmitReminder(admin, now),
    })
  } catch (e) {
    console.error("[reminder] getProfilesNeedingSubmitReminder", e)
  }

  try {
    batches.push({
      type: "submit_last_chance",
      list: await getProfilesNeedingSubmitLastChance(admin, now),
    })
  } catch (e) {
    console.error("[reminder] getProfilesNeedingSubmitLastChance", e)
  }

  try {
    batches.push({
      type: "checkin",
      list: await getProfilesNeedingCheckinReminder(admin, now),
    })
  } catch (e) {
    console.error("[reminder] getProfilesNeedingCheckinReminder", e)
  }

  try {
    batches.push({
      type: "checkin_last_chance",
      list: await getProfilesNeedingCheckinLastChance(admin, now),
    })
  } catch (e) {
    console.error("[reminder] getProfilesNeedingCheckinLastChance", e)
  }

  for (const { type, list } of batches) {
    await processBatch(env, admin, type, list)
  }
}
