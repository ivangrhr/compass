import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session, User } from "@supabase/supabase-js"
import { useQueryClient } from "@tanstack/react-query"
import { isSupabaseConfigured, supabase } from "@/lib/supabase"

export interface SignInResult {
  error: string | null
}

export interface SignUpResult {
  error: string | null
  /**
   * True after a successful sign-up when a session exists immediately (email
   * confirmation disabled). Caller routes to /onboarding.
   */
  needsOnboarding: boolean
  /**
   * True when the user row exists but there is no session yet — Supabase is
   * waiting for email confirmation before issuing a JWT.
   */
  needsEmailConfirmation: boolean
}

export interface AuthContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  isAuthenticated: boolean
  signIn: (email: string, password: string) => Promise<SignInResult>
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<SignUpResult>
  /** Resend the signup confirmation email (same Supabase project / Site URL). */
  resendSignupConfirmation: (email: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

/** If `getSession()` never settles (bad URL, blocked network, proxy), bail out so the UI is not stuck forever. */
const SESSION_INIT_TIMEOUT_MS = 12_000

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      console.warn(
        "[Compass] Supabase is not configured — add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart `npm run dev`.",
      )
      setSession(null)
      setLoading(false)
      return
    }

    let cancelled = false

    const initSession = async () => {
      try {
        const result = await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) => {
            window.setTimeout(() => {
              reject(
                new Error(
                  `Session init timed out after ${SESSION_INIT_TIMEOUT_MS / 1000}s`,
                ),
              )
            }, SESSION_INIT_TIMEOUT_MS)
          }),
        ])
        if (cancelled) return
        const { data, error } = result
        if (error) {
          console.warn("[Compass] getSession error:", error.message)
          setSession(null)
        } else {
          setSession(data.session ?? null)
        }
      } catch (e) {
        if (cancelled) return
        console.warn(
          "[Compass] Auth bootstrap failed — check VITE_SUPABASE_URL / network.",
          e,
        )
        setSession(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void initSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession ?? null)
      // Drop user-scoped caches on sign-in / sign-out so we never show one
      // user's profile to another after a re-auth.
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
        queryClient.removeQueries({ queryKey: ["profile"] })
        queryClient.removeQueries({ queryKey: ["company"] })
      }
    })

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [queryClient])

  const signIn = useCallback<AuthContextValue["signIn"]>(
    async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      return { error: error?.message ?? null }
    },
    [],
  )

  const signUp = useCallback<AuthContextValue["signUp"]>(
    async (email, password, fullName) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          // Stored in raw_user_meta_data. NOT used for authorization (see
          // Supabase security guidance: user_metadata is user-editable).
          // Onboarding (Day 3) will copy this into the profiles row.
          data: { full_name: fullName },
        },
      })
      if (error) {
        return {
          error: error.message ?? null,
          needsOnboarding: false,
          needsEmailConfirmation: false,
        }
      }

      const hasUser = Boolean(data.user)
      const hasSession = Boolean(data.session)
      const needsEmailConfirmation = hasUser && !hasSession
      const needsOnboarding = hasSession

      return {
        error: null,
        needsEmailConfirmation,
        needsOnboarding,
      }
    },
    [],
  )

  const resendSignupConfirmation = useCallback<
    AuthContextValue["resendSignupConfirmation"]
  >(async (email) => {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/` },
    })
    return { error: error?.message ?? null }
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isAuthenticated: !!session,
      signIn,
      signUp,
      resendSignupConfirmation,
      signOut,
    }),
    [session, loading, signIn, signUp, resendSignupConfirmation, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>")
  }
  return ctx
}
