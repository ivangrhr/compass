/**
 * Onboarding + invite helpers. Each function is a thin wrapper around a
 * Supabase call that maps Postgres / GoTrue errors onto user-friendly
 * messages and (where useful) does best-effort cleanup if a multi-step
 * operation half-succeeds.
 */

import { supabase } from "@/lib/supabase"
import type { InviteRole } from "@/types/database"

const INVITE_CODE_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no I, O, 0, 1 — easier to read aloud
const INVITE_CODE_LENGTH = 10

export interface InviteLookup {
  id: string
  company_id: string
  company_name: string
  role: InviteRole
  manager_id: string | null
  manager_name: string | null
  expires_at: string
}

/**
 * Cryptographically-random invite code. Uses crypto.getRandomValues with
 * rejection sampling so the distribution stays uniform across the 32-char
 * alphabet (avoiding the modulo bias that simple `% length` introduces).
 */
export function generateInviteCode(): string {
  const alphabet = INVITE_CODE_ALPHABET
  const buf = new Uint8Array(INVITE_CODE_LENGTH * 2)
  let out = ""

  while (out.length < INVITE_CODE_LENGTH) {
    crypto.getRandomValues(buf)
    for (let i = 0; i < buf.length && out.length < INVITE_CODE_LENGTH; i++) {
      const byte = buf[i]
      // 256 / 32 = 8 — every byte maps to a clean alphabet index, no bias.
      out += alphabet[byte % alphabet.length]
    }
  }

  return out
}

export interface CreateCompanyResult {
  companyId: string
}

/**
 * "Start a new company" path. Inserts a company, then a profile pointing to
 * it. If the profile insert fails (e.g. a partial RLS policy mismatch), we
 * try to delete the orphan company so the user can retry from a clean
 * state. RLS may block that deletion — that's fine, we surface the original
 * error either way.
 */
export async function createCompanyAndProfile(
  companyName: string,
  timezone: string,
  fullName: string,
  email: string,
): Promise<CreateCompanyResult> {
  const trimmedName = companyName.trim()
  if (trimmedName.length < 2 || trimmedName.length > 60) {
    throw new Error("Company name must be 2–60 characters.")
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) throw friendlyError(userError.message)
  if (!user) throw new Error("You're not signed in. Please log in again.")

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .insert({ name: trimmedName, timezone })
    .select("id")
    .single()

  if (companyError || !company) {
    throw friendlyError(companyError?.message ?? "Could not create company.")
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: user.id,
    company_id: company.id,
    role: "ceo",
    manager_id: null,
    full_name: fullName.trim(),
    email,
  })

  if (profileError) {
    // Best-effort cleanup of the orphan company so a retry doesn't leave
    // dangling rows. RLS on companies UPDATE/DELETE may reject this for
    // non-CEOs (and we just failed to create the CEO row), in which case
    // the row stays and the user is asked to contact support if they retry.
    await supabase.from("companies").delete().eq("id", company.id)
    throw friendlyError(profileError.message)
  }

  return { companyId: company.id }
}

/**
 * "Join an existing company" path. Calls the SECURITY DEFINER RPC which
 * does the lock-invite → insert-profile → mark-used dance in a single
 * transaction, so we can't end up with a profile + an unused invite (or a
 * used invite + no profile).
 */
export async function acceptInvite(
  code: string,
  fullName: string,
  email: string,
): Promise<void> {
  const { error } = await supabase.rpc("accept_invite_and_create_profile", {
    invite_code: code.trim(),
    user_full_name: fullName.trim(),
    user_email: email,
  })

  if (error) throw friendlyError(error.message)
}

/** Looks up an invite by code. Returns null when the code is invalid / used / expired. */
export async function lookupInvite(
  code: string,
): Promise<InviteLookup | null> {
  const trimmed = code.trim()
  if (!trimmed) return null

  const { data, error } = await supabase.rpc("lookup_invite", {
    invite_code: trimmed,
  })

  if (error) throw friendlyError(error.message)

  const rows = (data ?? []) as InviteLookup[]
  return rows[0] ?? null
}

export interface CreateInviteResult {
  code: string
  expiresAt: string
}

/**
 * Inserts a new invite for the current user's company. The RLS INSERT
 * policy enforces created_by = auth.uid() and role ∈ {manager, ceo}, so we
 * just pass company_id from the user's profile and let Postgres reject
 * malformed inputs.
 */
export async function createInvite(
  role: InviteRole,
  managerId: string | null,
  expiresInDays: number,
  companyId: string,
  createdBy: string,
): Promise<CreateInviteResult> {
  const code = generateInviteCode()
  const expiresAt = new Date(
    Date.now() + expiresInDays * 24 * 60 * 60 * 1000,
  ).toISOString()

  const { error } = await supabase.from("invites").insert({
    code,
    role,
    manager_id: managerId,
    company_id: companyId,
    created_by: createdBy,
    expires_at: expiresAt,
  })

  if (error) throw friendlyError(error.message)

  return { code, expiresAt }
}

/** Sets `expires_at = now()` so the invite is no longer accepted. */
export async function revokeInvite(inviteId: string): Promise<void> {
  const { error } = await supabase
    .from("invites")
    .update({ expires_at: new Date().toISOString() })
    .eq("id", inviteId)

  if (error) throw friendlyError(error.message)
}

/**
 * Maps the most common Postgres / Supabase error messages onto something
 * we'd be willing to show a CEO. Falls back to the raw message so we never
 * silently lose information during debugging.
 */
function friendlyError(message: string): Error {
  const m = message.toLowerCase()

  if (m.includes("invite not found")) {
    return new Error("That invite code isn't valid.")
  }
  if (m.includes("invite already used")) {
    return new Error("This invite has already been used.")
  }
  if (m.includes("invite has expired")) {
    return new Error("This invite has expired. Ask for a new one.")
  }
  if (m.includes("duplicate key") && m.includes("invites_code")) {
    return new Error("Could not generate a unique code. Please try again.")
  }
  if (m.includes("duplicate key") && m.includes("profiles_pkey")) {
    return new Error("You already have a profile in a company.")
  }
  if (m.includes("violates row-level security policy")) {
    return new Error(
      "You don't have permission to do that. Try logging out and back in.",
    )
  }
  return new Error(message)
}
