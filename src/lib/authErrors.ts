/** Supabase / GoTrue copy varies; normalize for UX branches. */
export function isEmailNotConfirmedError(message: string): boolean {
  const m = message.toLowerCase()
  return (
    m.includes("email not confirmed") ||
    m.includes("email address not confirmed") ||
    m.includes("not confirmed")
  )
}
