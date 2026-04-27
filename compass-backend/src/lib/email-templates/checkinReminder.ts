import { emailShell, firstName, type EmailProfile } from "./shared"

export function checkinReminder(
  profile: EmailProfile,
  weekStart: string,
  appBaseUrl: string,
): { subject: string; html: string } {
  const name = firstName(profile.full_name)
  const cta = `${appBaseUrl.replace(/\/$/, "")}/this-week`
  const subject = "How did this week go?"
  const html = emailShell({
    title: `Hi ${name}, check in on your priorities`,
    preheader: subject,
    bodyHtml: `<p>You’ve submitted priorities for <strong>${weekStart}</strong>. Take a moment to mark each one Done, Partial, or Not done so your week stays honest in Compass.</p>`,
    ctaLabel: "Open check-in",
    ctaUrl: cta,
  })
  return { subject, html }
}
