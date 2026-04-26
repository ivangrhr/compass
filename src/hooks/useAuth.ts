/**
 * Stub auth hook. Day 1 returns a static, logged-out shape so consumers
 * can compile and render. Day 2 replaces this with real Supabase auth
 * state (subscribe to onAuthStateChange, expose session + user, etc.).
 */

import type { Session, User } from "@supabase/supabase-js"

export interface UseAuthResult {
  session: Session | null
  user: User | null
  isLoading: boolean
  signOut: () => Promise<void>
}

export function useAuth(): UseAuthResult {
  return {
    session: null,
    user: null,
    isLoading: false,
    signOut: async () => {
      // Wired up on Day 2.
    },
  }
}
