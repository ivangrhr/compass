import { emailShell, firstName, type EmailProfile } from "./shared"

export function submitLastChance(
  profile: EmailProfile,
  weekStart: string,
  appBaseUrl: string,
): { subject: string; html: string } {
  const name = firstName(profile.full_name)
  const cta = `${appBaseUrl.replace(/\/$/, "")}/this-week`
  const subject = "Last chance to submit — window closes tonight"
  const html = emailShell({
    title: `Hi ${name}, submission closes soon`,
    preheader: subject,
    bodyHtml: `<p>We don’t have priorities logged for you for the week of <strong>${weekStart}</strong> yet. The submission window closes tonight — add your top 3 so nothing slips.</p>`,
    ctaLabel: "Submit priorities",
    ctaUrl: cta,
  })
  return { subject, html }
}
