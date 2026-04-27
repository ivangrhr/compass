import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/types/database"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** False when `.env.local` is missing or keys are blank — avoids a hung auth bootstrap. */
export const isSupabaseConfigured = Boolean(
  supabaseUrl?.trim() && supabaseAnonKey?.trim(),
)

if (!isSupabaseConfigured) {
  // Surfaced loudly during development so missing env vars fail fast
  // rather than producing confusing 401s downstream.
  console.warn(
    "[Compass] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment.",
  )
}

export const supabase = createClient<Database>(
  supabaseUrl ?? "",
  supabaseAnonKey ?? "",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
