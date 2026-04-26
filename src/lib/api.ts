/**
 * Thin wrapper around fetch() for calling the Hono backend on Cloudflare Workers.
 * The backend itself is built on Day 14 — for now this just centralizes the
 * base URL and JSON handling so callers don't have to repeat boilerplate.
 */

const HONO_API_BASE_URL = import.meta.env.VITE_HONO_API_BASE_URL ?? ""

export interface FetchHonoOptions extends Omit<RequestInit, "body"> {
  body?: unknown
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

export async function fetchHono<T = unknown>(
  path: string,
  options: FetchHonoOptions = {},
): Promise<T> {
  if (!HONO_API_BASE_URL) {
    throw new Error(
      "[Compass] VITE_HONO_API_BASE_URL is not set. The Hono backend is wired up on Day 14.",
    )
  }

  const url = `${HONO_API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`
  const { body, headers, ...rest } = options

  const response = await fetch(url, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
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

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
