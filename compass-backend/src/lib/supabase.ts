import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { CompassBindings } from "../types/env"

/**
 * Service-role Supabase client — **bypasses RLS**. Use only for trusted server-side
 * operations (cron, admin reads). Never expose this key to the browser.
 */
export function getSupabaseAdmin(
  env: Pick<CompassBindings, "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY">,
): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
