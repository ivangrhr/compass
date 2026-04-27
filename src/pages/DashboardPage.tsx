import { useState } from "react"
import { Link } from "react-router-dom"
import { Loader2 } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RoleBadge } from "@/components/RoleBadge"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import { useCurrentWeek } from "@/hooks/useCurrentWeek"
import { supabase } from "@/lib/supabase"

export default function DashboardPage() {
  const { profile, refetch } = useProfile()
  const { data: company, isLoading: companyLoading } = useCompany()
  const { data: weekData, loading: weekLoading } = useCurrentWeek()

  if (!profile) return null

  const isManagerOrCeo =
    profile.role === "manager" || profile.role === "ceo"

  const submittedCount =
    weekData?.priorities.filter((p) => p.title.trim().length > 0).length ?? 0
  const submittedHint = describeSubmissionState(weekData)

  const [reminderSaving, setReminderSaving] = useState(false)
  const remindersOn = profile.email_reminders_enabled !== false

  async function setEmailReminders(enabled: boolean) {
    if (!profile || reminderSaving) return
    setReminderSaving(true)
    const { error } = await supabase
      .from("profiles")
      .update({ email_reminders_enabled: enabled })
      .eq("id", profile.id)
    setReminderSaving(false)
    if (!error) await refetch()
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Compass
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-balance text-2xl font-semibold break-words">
            Welcome, {profile.full_name}
          </h1>
          <RoleBadge role={profile.role} />
        </div>
        <p className="text-sm text-muted-foreground">
          Your company:{" "}
          {companyLoading ? (
            <Loader2
              className="inline h-3.5 w-3.5 animate-spin align-[-2px]"
              aria-label="Loading company"
            />
          ) : (
            <span className="font-medium text-foreground">
              {company?.name ?? "—"}
            </span>
          )}
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Link
          to="/this-week"
          className="block rounded-lg outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Card className="h-full transition-colors hover:border-primary/40">
            <CardHeader>
              <CardDescription>Your priorities this week</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {weekLoading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                ) : weekData ? (
                  `${submittedCount}/3`
                ) : (
                  "—"
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {submittedHint}
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardHeader>
            <CardDescription>Recent completions</CardDescription>
            <CardTitle className="text-3xl tabular-nums">—</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Last week’s rollup lands here in Day 7.
          </CardContent>
        </Card>

        {isManagerOrCeo ? (
          <Card>
            <CardHeader>
              <CardDescription>Team activity</CardDescription>
              <CardTitle className="text-3xl tabular-nums">—</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {profile.role === "ceo"
                ? "Company-wide rollup."
                : "Your direct reports."}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardDescription>Email</CardDescription>
          <CardTitle className="text-base">Weekly reminders</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Compass can email you about priorities (Monday) and check-ins
            (Friday). You can turn this off anytime.
          </p>
          <div className="flex min-h-11 items-start gap-3 text-foreground">
            <input
              id="email-reminders"
              type="checkbox"
              className="mt-1.5 size-5 shrink-0 rounded border-input accent-primary"
              checked={remindersOn}
              disabled={reminderSaving}
              onChange={(e) => void setEmailReminders(e.target.checked)}
            />
            <Label
              htmlFor="email-reminders"
              className="cursor-pointer font-normal leading-snug"
            >
              Send me email reminders
              {reminderSaving ? (
                <Loader2
                  className="ml-2 inline h-3.5 w-3.5 animate-spin align-[-2px]"
                  aria-label="Saving"
                />
              ) : null}
            </Label>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function describeSubmissionState(
  data: ReturnType<typeof useCurrentWeek>["data"],
): string {
  if (!data) return "Set on Monday. Reviewed on Friday."
  switch (data.weekState) {
    case "SUBMISSION_OPEN":
      return "Not yet started — submission is open."
    case "SUBMISSION_OPEN_EDITING":
      return "Submitted. You can still edit until Wednesday."
    case "SUBMISSION_CLOSED_NO_DATA":
      return "Submission window closed."
    case "SUBMISSION_LOCKED":
      return "Submitted. Check-in opens Thursday."
    case "CHECKIN_OPEN":
      return "Time to mark how the week went."
    case "CHECKIN_LOCKED":
      return "Week complete."
    case "CHECKIN_MISSED":
      return "Check-in missed."
  }
}
