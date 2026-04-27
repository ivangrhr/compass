import { emailShell, firstName, type EmailProfile } from "./shared"

export function checkinLastChance(
  profile: EmailProfile,
  weekStart: string,
  appBaseUrl: string,
): { subject: string; html: string } {
  const name = firstName(profile.full_name)
  const cta = `${appBaseUrl.replace(/\/$/, "")}/this-week`
  const subject = "Final reminder — check-in closes tonight"
  const html = emailShell({
    title: `Hi ${name}, wrap up your check-in`,
    preheader: subject,
    bodyHtml: `<p>The check-in window for the week of <strong>${weekStart}</strong> closes tonight. Update your outcomes while it’s still open.</p>`,
    ctaLabel: "Complete check-in",
    ctaUrl: cta,
  })
  return { subject, html }
}
