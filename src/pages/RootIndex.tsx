import { Navigate } from "react-router-dom"
import { useAuth } from "@/hooks/useAuth"

/**
 * `/` decides where to send the user on Day 1 by checking the stub auth
 * hook. Day 2 swaps the stub for real Supabase session state, which makes
 * this redirect actually meaningful.
 */
export default function RootIndex() {
  const { session, isLoading } = useAuth()

  if (isLoading) return null

  return <Navigate to={session ? "/dashboard" : "/login"} replace />
}
