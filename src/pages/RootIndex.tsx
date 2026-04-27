import { Navigate } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/hooks/useAuth"
import { useProfile } from "@/hooks/useProfile"

/**
 * After email confirmation, Supabase sends users to Site URL (`/`) with tokens
 * in the query string. `detectSessionInUrl` establishes the session; we then
 * send users with no `profiles` row straight to onboarding (skip an extra
 * hop through `/dashboard`).
 */
export default function RootIndex() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { hasProfile, loading: profileLoading } = useProfile()

  const loading = authLoading || (isAuthenticated && profileLoading)

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <Loader2
          className="h-5 w-5 animate-spin text-muted-foreground"
          aria-label="Loading"
        />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!hasProfile) {
    return <Navigate to="/onboarding" replace />
  }

  return <Navigate to="/dashboard" replace />
}
