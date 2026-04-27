import { Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from "@/components/ProtectedRoute"
import RootIndex from "@/pages/RootIndex"
import LoginPage from "@/pages/LoginPage"
import SignupPage from "@/pages/SignupPage"
import OnboardingPage from "@/pages/OnboardingPage"
import DashboardPage from "@/pages/DashboardPage"
import ThisWeekPage from "@/pages/ThisWeekPage"
import HistoryPage from "@/pages/HistoryPage"
import TeamPage from "@/pages/TeamPage"
import CompanyPage from "@/pages/CompanyPage"
import InvitesPage from "@/pages/InvitesPage"
import NotFoundPage from "@/pages/NotFoundPage"

function App() {
  return (
    <Routes>
      <Route path="/" element={<RootIndex />} />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <SignupPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/onboarding"
        element={
          <ProtectedRoute allowMissingProfile>
            <AppShell>
              <OnboardingPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <AppShell>
              <DashboardPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/this-week"
        element={
          <ProtectedRoute>
            <AppShell>
              <ThisWeekPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <AppShell>
              <HistoryPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/team"
        element={
          <ProtectedRoute requiredRoles={["manager", "ceo"]}>
            <AppShell>
              <TeamPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/company"
        element={
          <ProtectedRoute requiredRoles={["ceo"]}>
            <AppShell>
              <CompanyPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/invites"
        element={
          <ProtectedRoute requiredRoles={["manager", "ceo"]}>
            <AppShell>
              <InvitesPage />
            </AppShell>
          </ProtectedRoute>
        }
      />

      <Route
        path="*"
        element={
          <AppShell>
            <NotFoundPage />
          </AppShell>
        }
      />
    </Routes>
  )
}

export default App
