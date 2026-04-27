import type { SupabaseClient } from "@supabase/supabase-js"

export interface AuthProfile {
  userId: string
  email: string
  fullName: string
  companyId: string
}

/**
 * Validates `Authorization: Bearer <jwt>` and loads the matching profile row.
 */
export async function getAuthProfile(
  admin: SupabaseClient,
  authorization: string | undefined,
): Promise<AuthProfile | null> {
  if (!authorization?.startsWith("Bearer ")) return null
  const jwt = authorization.slice("Bearer ".length).trim()
  if (!jwt) return null

  const { data: userData, error: userErr } = await admin.auth.getUser(jwt)
  if (userErr || !userData.user) return null

  const userId = userData.user.id

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("email, full_name, company_id")
    .eq("id", userId)
    .maybeSingle()

  if (profileErr || !profile) return null

  return {
    userId,
    email: profile.email,
    fullName: profile.full_name,
    companyId: profile.company_id,
  }
}
