import type { SupabaseClient } from "@supabase/supabase-js"
import { checkinLastChance } from "./email-templates/checkinLastChance"
import { checkinReminder } from "./email-templates/checkinReminder"
import { submitLastChance } from "./email-templates/submitLastChance"
import { submitReminder } from "./email-templates/submitReminder"
import type { ReminderType } from "./reminders"

export function renderForTest(
  type: ReminderType,
  args: {
    full_name: string
    email: string
    weekStart: string
    appBaseUrl: string
  },
): { subject: string; html: string } {
  const profile = { full_name: args.full_name, email: args.email }
  switch (type) {
    case "submit":
      return submitReminder(profile, args.weekStart, args.appBaseUrl)
    case "submit_last_chance":
      return submitLastChance(profile, args.weekStart, args.appBaseUrl)
    case "checkin":
      return checkinReminder(profile, args.weekStart, args.appBaseUrl)
    case "checkin_last_chance":
      return checkinLastChance(profile, args.weekStart, args.appBaseUrl)
  }
}

export async function insertReminderLogRaw(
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
