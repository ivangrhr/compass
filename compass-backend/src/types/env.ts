/**
 * Cloudflare Worker bindings (secrets + optional vars).
 * `wrangler types` can extend this later.
 */
export interface CompassBindings {
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
  RESEND_API_KEY: string
  /** Public app base URL for email CTAs (trailing slash optional). */
  COMPASS_APP_URL?: string
  /** Resend `from` address; defaults to `Compass <onboarding@resend.dev>`. */
  EMAIL_FROM?: string
  /** Comma-separated list of extra allowed CORS origins (localhost always allowed). */
  ALLOWED_ORIGINS?: string
}
