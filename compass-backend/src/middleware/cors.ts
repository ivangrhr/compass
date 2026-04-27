import { cors } from "hono/cors"
import type { MiddlewareHandler } from "hono"
import type { CompassBindings } from "../types/env"

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
]

function parseExtraOrigins(raw: string | undefined): string[] {
  if (!raw?.trim()) return []
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

/** `ALLOWED_ORIGINS` entry that allows any `https://<name>.pages.dev` preview/production host. */
const CF_PAGES_WILDCARD = "https://*.pages.dev"

function isCloudflarePagesOrigin(origin: string): boolean {
  try {
    const u = new URL(origin)
    return u.protocol === "https:" && u.hostname.endsWith(".pages.dev")
  } catch {
    return false
  }
}

function originAllowed(origin: string, extras: string[]): boolean {
  if (DEFAULT_DEV_ORIGINS.includes(origin)) return true
  if (extras.includes(origin)) return true
  const allowCfPages = extras.some(
    (e) => e === CF_PAGES_WILDCARD || e.toLowerCase() === "*.pages.dev",
  )
  if (allowCfPages && isCloudflarePagesOrigin(origin)) return true
  return false
}

/** CORS: localhost dev + optional `ALLOWED_ORIGINS` (comma-separated) for Pages/production. */
export function compassCors(): MiddlewareHandler<{ Bindings: CompassBindings }> {
  return cors({
    origin(origin, c) {
      const extra = parseExtraOrigins(c.env.ALLOWED_ORIGINS)
      const list = [...DEFAULT_DEV_ORIGINS, ...extra]
      if (!origin) return list[0] ?? "http://localhost:5173"
      return originAllowed(origin, extra) ? origin : null
    },
    allowHeaders: ["Authorization", "Content-Type"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    maxAge: 86400,
  })
}
