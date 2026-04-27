import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { toastError } from "@/lib/toast"
import { useAuth } from "@/hooks/useAuth"
import { useProfile } from "@/hooks/useProfile"
import type { Role } from "@/types/database"

interface ProtectedRouteProps {
  children: ReactNode
  /**
   * If set, the current profile.role must be in this list. Otherwise the
   * user is redirected to /dashboard with an error toast.
   */
  requiredRoles?: Role[]
  /**
   * If true, the user only needs to be authenticated — no profile row is
   * required. Used by /onboarding (which is where the profile gets created).
   */
  allowMissingProfile?: boolean
}

export function ProtectedRoute({
  children,
  requiredRoles,
  allowMissingProfile = false,
}: ProtectedRouteProps) {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { profile, hasProfile, loading: profileLoading } = useProfile()
  const location = useLocation()

  if (authLoading || (isAuthenticated && profileLoading)) {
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
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }

  if (!hasProfile && !allowMissingProfile) {
    return <Navigate to="/onboarding" replace />
  }

  if (requiredRoles && profile && !requiredRoles.includes(profile.role)) {
    // We render the redirect on the next tick so the toast shows up after
    // /dashboard has mounted. Calling toast() during render is fine — sonner
    // just queues it.
    toastError("You don't have access to that page.")
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

interface PublicOnlyRouteProps {
  children: ReactNode
}

/**
 * Inverse of ProtectedRoute: bounces already-authenticated users away from
 * /login and /signup so they don't see a sign-in form for an account they
 * already have.
 */
export function PublicOnlyRoute({ children }: PublicOnlyRouteProps) {
  const { isAuthenticated, loading } = useAuth()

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

  if (isAuthenticated) {
    // RootIndex sends users without a profile to /onboarding; others to /dashboard.
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
