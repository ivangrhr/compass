import { defaultFromAddress } from "./resend"
import type { CompassBindings } from "../types/env"

export function appBaseUrl(env: CompassBindings): string {
  return (env.COMPASS_APP_URL ?? "http://localhost:5173").replace(/\/$/, "")
}

export function fromAddress(env: CompassBindings): string {
  return env.EMAIL_FROM ?? defaultFromAddress()
}
