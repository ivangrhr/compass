import { useQuery } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/hooks/useAuth"
import type { Profile } from "@/types/database"

export const PROFILE_QUERY_KEY = ["profile"] as const

interface UseProfileResult {
  profile: Profile | null
  loading: boolean
  error: Error | null
  hasProfile: boolean
  refetch: () => Promise<unknown>
}

/**
 * Loads the current user's row from public.profiles. Returns null (not an
 * error) when the row doesn't exist yet — that's the "needs onboarding"
 * state. RLS restricts this to auth.uid() = id, so we don't need to filter
 * client-side, but doing so makes the intent obvious and survives any RLS
 * policy refactor.
 */
export function useProfile(): UseProfileResult {
  const { user, loading: authLoading } = useAuth()

  const query = useQuery<Profile | null, Error>({
    queryKey: [...PROFILE_QUERY_KEY, user?.id ?? null],
    enabled: !!user && !authLoading,
    queryFn: async () => {
      if (!user) return null

      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, company_id, role, manager_id, full_name, email, email_reminders_enabled, created_at",
        )
        .eq("id", user.id)
        .maybeSingle()

      if (error) throw error
      return (data as Profile | null) ?? null
    },
  })

  return {
    profile: query.data ?? null,
    loading: authLoading || (!!user && query.isLoading),
    error: query.error ?? null,
    hasProfile: !!query.data,
    refetch: query.refetch,
  }
}
