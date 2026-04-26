/**
 * Stub profile hook. Day 1 returns null so screens can branch on the
 * "not yet loaded / no profile" case without exploding. Day 2 replaces
 * this with a TanStack Query that loads the row from `profiles` for the
 * current authenticated user.
 */

import type { Profile } from "@/types/database"

export interface UseProfileResult {
  profile: Profile | null
  isLoading: boolean
  error: Error | null
}

export function useProfile(): UseProfileResult {
  return {
    profile: null,
    isLoading: false,
    error: null,
  }
}
