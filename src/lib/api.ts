/**
 * Fetch helper for the Hono backend on Cloudflare Workers (`compass-backend/`).
 * Attaches the current Supabase session JWT when available.
 */

import { isSupabaseConfigured, supabase } from "@/lib/supabase"

const HONO_API_BASE_URL = import.meta.env.VITE_HONO_API_BASE_URL ?? ""

export interface FetchHonoOptions extends Omit<RequestInit, "body" | "headers"> {
  body?: unknown
  /** Merged after default headers; overrides auto `Authorization` if set. */
  headers?: HeadersInit
}

export class HonoApiError extends Error {
  status: number
  payload: unknown

  constructor(status: number, message: string, payload: unknown) {
    super(message)
    this.name = "HonoApiError"
    this.status = status
    this.payload = payload
  }
}

export interface HealthResponse {
  status: "ok"
  timestamp: string
}

export interface AuthContextResponse {
  user_id: string
  company_id: string | null
  role: string | null
}

async function bearerFromSession(): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return token?.trim() ? token : null
}

export async function fetchHono<T = unknown>(
  path: string,
  options: FetchHonoOptions = {},
): Promise<T> {
  if (!HONO_API_BASE_URL.trim()) {
    throw new Error(
      "[Compass] VITE_HONO_API_BASE_URL is not set. Add it to `.env.local` (e.g. http://localhost:8787 for local Workers).",
    )
  }

  const url = `${HONO_API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`
  const { body, headers: headersInit, ...rest } = options

  const headers = new Headers(headersInit ?? undefined)
  const hasBody = body !== undefined

  if (hasBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  if (!headers.has("Authorization")) {
    const bearer = await bearerFromSession()
    if (bearer) headers.set("Authorization", `Bearer ${bearer}`)
  }

  const response = await fetch(url, {
    ...rest,
    headers,
    body: hasBody ? JSON.stringify(body) : undefined,
  })

  const text = await response.text()
  const payload = text ? safeJsonParse(text) : null

  if (!response.ok) {
    const message =
      (payload && typeof payload === "object" && "message" in payload
        ? String((payload as { message: unknown }).message)
        : null) ?? `Hono request failed with status ${response.status}`
    throw new HonoApiError(response.status, message, payload)
  }

  return payload as T
}

/** `GET /health` — no auth required. */
export function fetchHealth(): Promise<HealthResponse> {
  return fetchHono<HealthResponse>("/health", { method: "GET" })
}

/** `GET /test/auth-context` — requires a signed-in Supabase user (JWT). */
export function fetchAuthContextTest(): Promise<AuthContextResponse> {
  return fetchHono<AuthContextResponse>("/test/auth-context", { method: "GET" })
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
