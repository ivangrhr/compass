import { useNavigate } from "react-router-dom"
import { AlertTriangle, RefreshCw, Users } from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { TeamMemberCard } from "@/components/TeamMemberCard"
import { WeekSelector } from "@/components/WeekSelector"
import { PageEmptyState } from "@/components/layout/PageEmptyState"
import { ListRowSkeleton, StatGridSkeleton } from "@/components/layout/PageSkeleton"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useTeam } from "@/hooks/useTeam"
import { useProfile } from "@/hooks/useProfile"
import { cn } from "@/lib/utils"

const CHART_GRID = { stroke: "hsl(var(--border))", strokeDasharray: "3 3" as const }

export default function TeamPage() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const {
    reports,
    stats,
    teamChartSeries,
    weekForSelector,
    setWeekForSelector,
    currentWeekStart,
    timezone,
    isViewingCurrentWeek,
    loading,
    isWeekRefetching,
    error,
    refetch,
  } = useTeam()

  if (!profile) return null

  return (
    <div className="min-w-0 space-y-6 md:space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Team
          </p>
          <h1 className="text-2xl font-semibold">Your direct reports</h1>
          <p className="text-sm text-muted-foreground">
            {reports.length} {reports.length === 1 ? "person" : "people"} on your team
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
          <StatGridSkeleton columns={3} />
        ) : stats ? (
          <section className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                <CardDescription>
                  Submission rate{isViewingCurrentWeek ? " this week" : " (selected week)"}
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                  {stats.submissionLabel}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <p className="text-xs text-muted-foreground">
                  Share of your team who submitted at least one priority for the week you&apos;re
                  viewing.
                </p>
              </CardContent>
            </Card>

            <Card title="Done counts as 1, Partial as 0.5, divided by every priority row from last week.">
              <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                <CardDescription>Completion rate last week</CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                  {stats.completionLastWeekPct}%
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <p className="text-xs text-muted-foreground">
                  Across everyone on your team — last completed week (
                  <span className="font-medium text-foreground">
                    week of {stats.lastCompletedWeekStart}
                  </span>
                  ), regardless of the week selector.
                </p>
              </CardContent>
            </Card>

            <Card
              className={cn(
                stats.atRiskCount > 0 &&
                  "border-amber-200/80 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20",
              )}
            >
              <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                <div className="flex items-center gap-2">
                  <CardDescription>At-risk this week</CardDescription>
                  {stats.atRiskCount > 0 ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden />
                  ) : null}
                </div>
                <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                  {stats.atRiskCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <p className="text-xs text-muted-foreground">
                  Missed the current submission window, or finished last week with zero priorities
                  marked done.
                </p>
              </CardContent>
            </Card>
          </section>
        ) : null}

        {!loading && reports.length > 0 && teamChartSeries.length > 0 ? (
          <Card>
            <CardHeader className="space-y-1 px-5 pb-2 pt-5">
              <CardDescription>Team performance</CardDescription>
              <CardTitle className="text-base font-medium">
                Completion rate · last 8 weeks
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={teamChartSeries}
                    margin={{ top: 8, right: 4, left: 0, bottom: 20 }}
                  >
                    <CartesianGrid {...CHART_GRID} horizontal vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 11,
                        fill: "hsl(var(--muted-foreground))",
                      }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                      height={36}
                    />
                    <YAxis
                      domain={[0, 100]}
                      width={40}
                      tickFormatter={(v) => `${v}%`}
                      tick={{
                        fontSize: 11,
                        fill: "hsl(var(--muted-foreground))",
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        fontSize: 12,
                        border: "1px solid hsl(var(--border))",
                        background: "hsl(var(--card))",
                      }}
                      formatter={(value) => [`${value ?? 0}%`, "Completion"]}
                      labelFormatter={(_, p) => {
                        const ws = p?.[0]?.payload?.weekStart as string | undefined
                        return ws ? `Week of ${ws}` : ""
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="completionPct"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      dot={{ r: 3, fill: "#4f46e5" }}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {loading ? (
          <ListRowSkeleton rows={3} />
        ) : reports.length === 0 ? (
          <PageEmptyState
            icon={Users}
            title="No direct reports yet"
            description="The CEO can assign reports to you, or invite managers and employees from Invites."
            action={
              <Button className="min-h-11" onClick={() => navigate("/invites")}>
                Open Invites
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {reports.map((m) => (
              <TeamMemberCard key={m.profile.id} member={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
