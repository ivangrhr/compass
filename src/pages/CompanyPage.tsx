import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { BarChart2, Building2, RefreshCw } from "lucide-react"
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ManagerGroupCard } from "@/components/ManagerGroupCard"
import { TeamMemberCard } from "@/components/TeamMemberCard"
import { WeekSelector } from "@/components/WeekSelector"
import { PageEmptyState } from "@/components/layout/PageEmptyState"
import { ChartSkeleton, ListRowSkeleton, StatGridSkeleton } from "@/components/layout/PageSkeleton"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useCompanyOverview } from "@/hooks/useCompanyOverview"
import { useProfile } from "@/hooks/useProfile"
import { cn } from "@/lib/utils"

type ViewMode = "by_manager" | "all_people"
type CompanyChartMetric = "submission" | "completion"

export default function CompanyPage() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const [viewMode, setViewMode] = useState<ViewMode>("by_manager")
  const [chartMetric, setChartMetric] = useState<CompanyChartMetric>("submission")
  const {
    company,
    profiles,
    profilesWithStatus,
    managerGroups,
    chartSeries,
    stats,
    weekForSelector,
    setWeekForSelector,
    currentWeekStart,
    timezone,
    isViewingCurrentWeek,
    loading,
    isWeekRefetching,
    error,
    refetch,
  } = useCompanyOverview()

  if (!profile) return null

  const soloCeo = profiles.length === 1

  return (
    <div className="min-w-0 space-y-6 md:space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold tracking-wider text-indigo-600 dark:text-indigo-400">
            EXECUTIVE VIEW
          </p>
          <h1 className="text-balance text-2xl font-semibold break-words">
            {company?.name ?? (loading ? "…" : "Company")}
          </h1>
          <p className="text-sm text-muted-foreground">
            Company-wide visibility · {profiles.length}{" "}
            {profiles.length === 1 ? "person" : "people"}
          </p>
        </div>
        {timezone && currentWeekStart && weekForSelector ? (
          <WeekSelector
            timezone={timezone}
            selectedWeekStart={weekForSelector}
            currentWeekStart={currentWeekStart}
            onChange={setWeekForSelector}
            className="shrink-0"
          />
        ) : null}
      </header>

      {error ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error.message}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Retry
          </Button>
        </div>
      ) : null}

      <div
        className={cn(
          "min-w-0 space-y-6 transition-opacity duration-200 md:space-y-8",
          isWeekRefetching && "opacity-60",
        )}
      >
        {loading ? (
          <>
            <StatGridSkeleton columns={4} />
            <ChartSkeleton />
            <ListRowSkeleton rows={2} />
          </>
        ) : stats && !soloCeo ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                  <CardDescription>
                    Submission rate{isViewingCurrentWeek ? " this week" : " (selected week)"}
                  </CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                    {stats.totalSubmissionRatePct}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-5">
                  <p className="text-xs text-muted-foreground">
                    {stats.totalSubmissionNumerator} of {stats.totalSubmissionDenominator}{" "}
                    submitted at least one priority.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                  <CardDescription>Completion rate (last completed week)</CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                    {stats.totalCompletionRatePct}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-5">
                  <p className="text-xs text-muted-foreground">
                    Company-wide weighted completion for the week immediately before the current
                    company week.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                  <CardDescription>Active managers</CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                    {stats.activeManagerCount}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-5">
                  <p className="text-xs text-muted-foreground">
                    Managers or CEOs who have at least one direct report in Compass.
                  </p>
                </CardContent>
              </Card>

              <Card
                className={cn(
                  stats.atRiskCount > 0 &&
                    stats.submissionWindowClosedForSelected &&
                    "border-amber-200/80 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20",
                )}
              >
                <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                  <CardDescription>
                    {stats.submissionWindowClosedForSelected
                      ? "At-risk (selected week)"
                      : "Not yet submitted (selected week)"}
                  </CardDescription>
                  <CardTitle
                    className={cn(
                      "text-3xl font-semibold tabular-nums tracking-tight",
                      stats.atRiskCount > 0 &&
                        stats.submissionWindowClosedForSelected &&
                        "animate-pulse text-amber-950 dark:text-amber-100",
                    )}
                  >
                    {stats.atRiskCount}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-5">
                  <p className="text-xs text-muted-foreground">
                    {stats.submissionWindowClosedForSelected
                      ? "People with no priorities for the selected week after the submission window closed."
                      : "People who have not submitted priorities for the selected week yet — the window is still open."}
                  </p>
                </CardContent>
              </Card>
            </section>

            {chartSeries.length > 0 ? (
              <section aria-label="Company trend, last 8 weeks" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-foreground">Trends</h2>
                  <div className="flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs font-medium">
                    <button
                      type="button"
                      className={cn(
                        "min-h-11 rounded-md px-3 py-1.5 transition-colors",
                        chartMetric === "submission"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      aria-pressed={chartMetric === "submission"}
                      onClick={() => setChartMetric("submission")}
                    >
                      Submission rate
                    </button>
                    <button
                      type="button"
                      className={cn(
                        "min-h-11 rounded-md px-3 py-1.5 transition-colors",
                        chartMetric === "completion"
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      aria-pressed={chartMetric === "completion"}
                      onClick={() => setChartMetric("completion")}
                    >
                      Completion rate
                    </button>
                  </div>
                </div>
                <div className="h-[220px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartSeries}
                      margin={{ top: 8, right: 4, left: 0, bottom: 20 }}
                    >
                      <XAxis
                        dataKey="label"
                        tick={{
                          fontSize: 11,
                          fill: "hsl(var(--muted-foreground))",
                        }}
                        axisLine={false}
                        tickLine={false}
                        height={36}
                      />
                      <YAxis
                        width={40}
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{
                          fontSize: 11,
                          fill: "hsl(var(--muted-foreground))",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "hsl(var(--muted) / 0.25)" }}
                        contentStyle={{
                          borderRadius: 8,
                          fontSize: 12,
                          border: "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                        }}
                        formatter={(value) => [`${value ?? 0}%`, chartMetric === "submission" ? "Submitted" : "Completion"]}
                        labelFormatter={(_, payload) => {
                          const w = payload?.[0]?.payload?.weekStart as string | undefined
                          return w ? `Week of ${w}` : ""
                        }}
                      />
                      <Bar
                        dataKey={chartMetric === "submission" ? "submissionPct" : "completionPct"}
                        name={chartMetric === "submission" ? "Submission rate" : "Completion rate"}
                        radius={[4, 4, 0, 0]}
                        fill="#4f46e5"
                        activeBar={{ fill: "#4338ca", opacity: 1 }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            ) : null}

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">People</h2>
                <div className="flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    className={cn(
                      "min-h-11 rounded-md px-3 py-1.5 transition-colors",
                      viewMode === "by_manager"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    aria-pressed={viewMode === "by_manager"}
                    onClick={() => setViewMode("by_manager")}
                  >
                    By manager
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "min-h-11 rounded-md px-3 py-1.5 transition-colors",
                      viewMode === "all_people"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    aria-pressed={viewMode === "all_people"}
                    onClick={() => setViewMode("all_people")}
                  >
                    All people
                  </button>
                </div>
              </div>

              {viewMode === "by_manager" ? (
                managerGroups.length === 0 ? (
                  <PageEmptyState
                    icon={BarChart2}
                    title="No reporting lines yet"
                    description="Assign managers on profiles or send invites that attach people to a manager."
                    action={
                      <Button className="min-h-11" variant="outline" onClick={() => navigate("/invites")}>
                        Open Invites
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {managerGroups.map((g) => (
                      <ManagerGroupCard key={g.manager.id} group={g} />
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  {profilesWithStatus.map((m) => (
                    <TeamMemberCard key={m.profile.id} member={m} />
                  ))}
                </div>
              )}
            </section>
          </>
        ) : soloCeo ? (
          <PageEmptyState
            icon={Building2}
            title="Your team hasn't joined yet"
            description="Generate invites so managers and employees can land in your company."
            action={
              <Button className="min-h-11" asChild>
                <Link to="/invites">Open Invites</Link>
              </Button>
            }
          />
        ) : null}
      </div>
    </div>
  )
}
