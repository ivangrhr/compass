import { emailShell, firstName, type EmailProfile } from "./shared"

export function submitReminder(
  profile: EmailProfile,
  weekStart: string,
  appBaseUrl: string,
): { subject: string; html: string } {
  const name = firstName(profile.full_name)
  const cta = `${appBaseUrl.replace(/\/$/, "")}/this-week`
  const subject = "It’s Monday — what are your top 3 priorities this week?"
  const html = emailShell({
    title: `Hi ${name}, time to set your week`,
    preheader: subject,
    bodyHtml: `<p>This week starts <strong>${weekStart}</strong> (company calendar). Add your three priorities so your team knows what you’re driving toward.</p>`,
    ctaLabel: "Open This week",
    ctaUrl: cta,
  })
  return { subject, html }
}
