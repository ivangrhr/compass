import { Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"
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

/**
 * Day 1 routing.
 *
 * Every "protected" route is rendered inside <AppShell> so the navbar
 * shows up consistently. We do NOT yet enforce auth — Day 2 introduces a
 * <RequireAuth> wrapper that redirects to /login when there's no session.
 */
function App() {
  return (
    <Routes>
      <Route path="/" element={<RootIndex />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        path="/onboarding"
        element={
          <AppShell>
            <OnboardingPage />
          </AppShell>
        }
      />
      <Route
        path="/dashboard"
        element={
          <AppShell>
            <DashboardPage />
          </AppShell>
        }
      />
      <Route
        path="/this-week"
        element={
          <AppShell>
            <ThisWeekPage />
          </AppShell>
        }
      />
      <Route
        path="/history"
        element={
          <AppShell>
            <HistoryPage />
          </AppShell>
        }
      />
      <Route
        path="/team"
        element={
          <AppShell>
            <TeamPage />
          </AppShell>
        }
      />
      <Route
        path="/company"
        element={
          <AppShell>
            <CompanyPage />
          </AppShell>
        }
      />
      <Route
        path="/invites"
        element={
          <AppShell>
            <InvitesPage />
          </AppShell>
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
