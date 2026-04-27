import { Hono } from "hono"
import { getSupabaseAdmin } from "../lib/supabase"
import type { CompassBindings } from "../types/env"

export const testAuthContextRoutes = new Hono<{ Bindings: CompassBindings }>()

/**
 * Validates `Authorization: Bearer <jwt>` via Supabase Auth, then loads `profiles`
 * with the service-role client (RLS bypass — server only).
 */
testAuthContextRoutes.get("/auth-context", async (c) => {
  const auth = c.req.header("Authorization")
  if (!auth?.startsWith("Bearer ")) {
    return c.json({ message: "Unauthorized" }, 401)
  }

  const jwt = auth.slice("Bearer ".length).trim()
  if (!jwt) {
    return c.json({ message: "Unauthorized" }, 401)
  }

  const admin = getSupabaseAdmin(c.env)
  const { data: userData, error: userErr } = await admin.auth.getUser(jwt)

  if (userErr || !userData.user) {
    return c.json({ message: "Invalid or expired token" }, 401)
  }

  const userId = userData.user.id

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("company_id, role")
    .eq("id", userId)
    .maybeSingle()

  if (profileErr) {
    return c.json({ message: profileErr.message }, 500)
  }

  return c.json({
    user_id: userId,
    company_id: profile?.company_id ?? null,
    role: profile?.role ?? null,
  })
})
