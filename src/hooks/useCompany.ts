import { useQuery } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import { useProfile } from "@/hooks/useProfile"
import type { Company } from "@/types/database"

/**
 * Fetches the company row for the current user. Depends on `useProfile()`
 * already having a `company_id` to look up.
 */
export function useCompany() {
  const { profile } = useProfile()

  return useQuery<Company | null, Error>({
    queryKey: ["company", profile?.company_id ?? null],
    enabled: !!profile?.company_id,
    queryFn: async () => {
      if (!profile) return null
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, timezone, created_at")
        .eq("id", profile.company_id)
        .maybeSingle()
      if (error) throw error
      return (data as Company | null) ?? null
    },
  })
}
