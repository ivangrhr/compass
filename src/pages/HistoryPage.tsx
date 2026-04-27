import { useMemo, useState, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { addDays, format, parseISO } from "date-fns"
import { Archive, Flame, RefreshCw } from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { HistoryWeekCard } from "@/components/HistoryWeekCard"
import { PageEmptyState } from "@/components/layout/PageEmptyState"
import {
  ChartSkeleton,
  ListRowSkeleton,
  StatGridSkeleton,
} from "@/components/layout/PageSkeleton"
import { StreakWeekStrip } from "@/components/StreakWeekStrip"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  buildCompletionStats,
  useHistory,
  type WeekHistoryItem,
} from "@/hooks/useHistory"
import { useCurrentWeek } from "@/hooks/useCurrentWeek"
import { useProfile } from "@/hooks/useProfile"
import { useCompany } from "@/hooks/useCompany"
import {
  buildPersonalTrend12,
  buildStreakSquares8,
  buildWeekHistoryMap,
} from "@/lib/historyTrends"
import { formatWeekRange } from "@/lib/dates"

type TimeRange = "12w" | "6m" | "all"
type StatusFilter = "all" | "complete" | "missed"

function oldestWeekStartForRange(
  currentMonday: string,
  range: TimeRange,
): string | null {
  const anchor = parseISO(`${currentMonday}T12:00:00Z`)
  if (range === "12w") return format(addDays(anchor, -7 * 11), "yyyy-MM-dd")
  if (range === "6m") return format(addDays(anchor, -182), "yyyy-MM-dd")
  return null
}

function weekItemFromCurrentWeekData(
  weekStart: string,
  timezone: string,
  priorities: WeekHistoryItem["priorities"],
  completionsByPriorityId: WeekHistoryItem["completionsByPriorityId"],
): WeekHistoryItem {
  return {
    weekStart,
    weekRange: formatWeekRange(weekStart, timezone),
    state: "in_progress",
    priorities,
    completionsByPriorityId,
    completionStats: buildCompletionStats(priorities, completionsByPriorityId),
  }
}

const CHART_GRID = { stroke: "hsl(var(--border))", strokeDasharray: "3 3" as const }

export default function HistoryPage() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const { data: company } = useCompany()
  const {
    timezone,
    currentWeekStart,
    pastWeeks,
    currentWeekFromQuery,
    stats,
    loading,
    error,
    refetch,
  } = useHistory()
  const cw = useCurrentWeek()

  const [timeRange, setTimeRange] = useState<TimeRange>("12w")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [visiblePastCount, setVisiblePastCount] = useState(12)

  const mergedCurrentWeek = useMemo((): WeekHistoryItem | null => {
    if (!timezone || !currentWeekStart) return null
    if (currentWeekFromQuery) return currentWeekFromQuery
    if (!cw.data) return null
    return weekItemFromCurrentWeekData(
      cw.data.weekStart,
      cw.data.timezone,
      cw.data.priorities,
      cw.data.completionsByPriorityId,
    )
  }, [timezone, currentWeekStart, currentWeekFromQuery, cw.data])

  const weekMap = useMemo(
    () => buildWeekHistoryMap(pastWeeks, mergedCurrentWeek),
    [pastWeeks, mergedCurrentWeek],
  )

  const personalTrend12 = useMemo(
    () =>
      currentWeekStart && timezone
        ? buildPersonalTrend12(currentWeekStart, timezone, weekMap)
        : [],
    [currentWeekStart, timezone, weekMap],
  )

  const streakSquares8 = useMemo(
    () =>
      currentWeekStart && timezone
        ? buildStreakSquares8(currentWeekStart, timezone, weekMap)
        : [],
    [currentWeekStart, timezone, weekMap],
  )

  const filteredPastWeeks = useMemo(() => {
    if (!currentWeekStart) return []
    const oldest = oldestWeekStartForRange(currentWeekStart, timeRange)
    let rows = pastWeeks.slice()
    if (oldest) rows = rows.filter((w) => w.weekStart >= oldest)
    if (statusFilter === "complete") {
      rows = rows.filter((w) => w.state === "complete")
    } else if (statusFilter === "missed") {
      rows = rows.filter((w) => w.state === "submitted_only")
    }
    return rows
  }, [pastWeeks, currentWeekStart, timeRange, statusFilter])

  const visiblePast = filteredPastWeeks.slice(0, visiblePastCount)
  const hasMorePast = filteredPastWeeks.length > visiblePastCount

  const showEmpty =
    !loading &&
    !error &&
    stats?.weeksTracked === 0 &&
    (!mergedCurrentWeek || mergedCurrentWeek.priorities.length === 0)

  if (!profile) return null

  return (
    <div className="min-w-0 space-y-6 md:space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Archive
          </p>
          <h1 className="text-2xl font-semibold">Your weekly history</h1>
          <p className="text-sm text-muted-foreground">
            {profile.full_name}
            {company?.name ? (
              <>
                {" "}
                · <span className="text-foreground">{company.name}</span>
              </>
            ) : null}
          </p>
          {timezone ? (
            <p className="text-xs text-muted-foreground">
              Week boundaries use <span className="font-medium">{timezone}</span>
            </p>
          ) : null}
        </div>
        {stats && stats.weeksTracked > 0 ? (
          <Badge variant="outline" className="shrink-0 px-3 py-1.5 text-sm">
            {stats.weeksTracked} week{stats.weeksTracked === 1 ? "" : "s"} tracked
          </Badge>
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

      {loading ? (
        <div className="space-y-6">
          <StatGridSkeleton columns={3} />
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
          <ListRowSkeleton rows={4} />
        </div>
      ) : showEmpty ? (
        <PageEmptyState
          icon={Archive}
          title="No history yet"
          description="Submit your first priorities when the week opens. Your archive and trends will appear here."
          action={
            <Button className="min-h-11" onClick={() => navigate("/this-week")}>
              Go to This Week
            </Button>
          }
        />
      ) : (
        <>
          {stats ? (
            <section className="grid gap-4 md:grid-cols-3">
              <StatCard
                label="Submission rate"
                value={`${stats.submissionRatePct}%`}
                hint="Weeks with priorities ÷ weeks since you joined."
              />
              <StatCard
                label="Completion rate"
                value={`${stats.completionRatePct}%`}
                hint="Done counts as 1, Partial as 0.5, across every priority you’ve logged."
                titleAttr="Done counts as 1, Partial as 0.5, divided by all priority rows."
              />
              <StatCard
                label="Current streak"
                value={`${stats.currentStreakWeeks} week${stats.currentStreakWeeks === 1 ? "" : "s"}`}
                hint="Back-to-back weeks with 3 priorities and a full check-in."
                icon={
                  stats.currentStreakWeeks > 0 ? (
                    <Flame className="h-4 w-4 text-orange-500" aria-hidden />
                  ) : null
                }
                footer={
                  streakSquares8.length > 0 ? (
                    <div className="mt-3 space-y-1.5 border-t border-border/60 pt-3">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Last 8 weeks
                      </p>
                      <StreakWeekStrip weeks={streakSquares8} />
                    </div>
                  ) : null
                }
              />
            </section>
          ) : null}

          {currentWeekStart && timezone ? (
            <section className="space-y-3">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">Your trends</h2>
                <p className="text-xs text-muted-foreground">
                  Last 12 weeks · company timezone
                </p>
              </div>
              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                    <CardDescription>Submission over time</CardDescription>
                    <CardTitle className="text-base font-medium">
                      Did you submit priorities?
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 pb-5">
                    <div className="h-[220px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={personalTrend12}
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
                            formatter={(value) => {
                              const n = Number(value)
                              return [
                                `${n}% · ${n >= 100 ? "Submitted" : "Not submitted"}`,
                                "Submission",
                              ]
                            }}
                            labelFormatter={(_, p) => {
                              const ws = p?.[0]?.payload?.weekStart as string | undefined
                              return ws ? `Week of ${ws}` : ""
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="submissionPct"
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

                <Card>
                  <CardHeader className="space-y-1 px-5 pb-2 pt-5">
                    <CardDescription>Completion over time</CardDescription>
                    <CardTitle className="text-base font-medium">
                      Priorities marked done
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 pb-5">
                    <div className="h-[220px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={personalTrend12}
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
                            formatter={(value) => [`${value ?? 0}%`, "Done share"]}
                            labelFormatter={(_, p) => {
                              const ws = p?.[0]?.payload?.weekStart as string | undefined
                              return ws ? `Week of ${ws}` : ""
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="completionDonePct"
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
              </div>
            </section>
          ) : null}

          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="history-range">Time range</Label>
              <Select
                value={timeRange}
                onValueChange={(v) => {
                  setTimeRange(v as TimeRange)
                  setVisiblePastCount(12)
                }}
              >
                <SelectTrigger id="history-range" className="h-11 w-full min-w-0 max-w-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="12w">Last 12 weeks</SelectItem>
                  <SelectItem value="6m">Last 6 months</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="history-status">Status</Label>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v as StatusFilter)
                  setVisiblePastCount(12)
                }}
              >
                <SelectTrigger id="history-status" className="h-11 w-full min-w-0 max-w-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="complete">Completed weeks only</SelectItem>
                  <SelectItem value="missed">Missed check-ins</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            {mergedCurrentWeek ? (
              <HistoryWeekCard
                item={mergedCurrentWeek}
                isCurrentWeek
                onGoToThisWeek={() => navigate("/this-week")}
              />
            ) : null}
            {visiblePast.map((w) => (
              <HistoryWeekCard key={w.weekStart} item={w} />
            ))}
          </div>

          {hasMorePast ? (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-6"
                onClick={() => setVisiblePastCount((n) => n + 12)}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  hint,
  titleAttr,
  icon,
  footer,
}: {
  label: string
  value: string
  hint: string
  titleAttr?: string
  icon?: ReactNode
  footer?: ReactNode
}) {
  return (
    <Card title={titleAttr}>
      <CardHeader className="space-y-2 px-5 pb-2 pt-5">
        <div className="flex items-center justify-between gap-2">
          <CardDescription>{label}</CardDescription>
          {icon}
        </div>
        <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
          {value}
        </CardTitle>
        {footer}
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}
