import type { CompassBindings } from "../types/env"

export interface SendEmailArgs {
  to: string
  subject: string
  html: string
  from: string
}

export type SendEmailResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; status?: number }

/**
 * Sends a single email via Resend HTTP API.
 */
export async function sendEmail(
  env: Pick<CompassBindings, "RESEND_API_KEY">,
  args: SendEmailArgs,
): Promise<SendEmailResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: args.from,
      to: [args.to],
      subject: args.subject,
      html: args.html,
    }),
  })

  const text = await res.text()
  let json: { id?: string; message?: string } | null = null
  try {
    json = text ? (JSON.parse(text) as { id?: string; message?: string }) : null
  } catch {
    // non-JSON body
  }

  if (!res.ok) {
    return {
      ok: false,
      error: json?.message ?? (text || `Resend HTTP ${res.status}`),
      status: res.status,
    }
  }

  return { ok: true, id: json?.id }
}

export function defaultFromAddress(): string {
  return "Compass <onboarding@resend.dev>"
}
