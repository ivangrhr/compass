import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export function StatGridSkeleton({
  columns = 3,
  className,
}: {
  columns?: 3 | 4
  className?: string
}) {
  const n = columns === 4 ? 4 : 3
  return (
    <div
      className={cn(
        "grid gap-4",
        columns === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3",
        className,
      )}
    >
      {Array.from({ length: n }, (_, i) => (
        <Card key={i}>
          <CardHeader className="space-y-2 px-5 pb-2 pt-5">
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
            <div className="h-9 w-20 animate-pulse rounded bg-muted" />
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-[200px] animate-pulse rounded-lg border border-border bg-muted/30",
        className,
      )}
    />
  )
}

export function ListRowSkeleton({
  rows = 3,
  className,
}: {
  rows?: number
  className?: string
}) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-lg border border-border bg-muted/30"
        />
      ))}
    </div>
  )
}

/** Header + priority slots placeholder for This Week. */
export function ThisWeekPageSkeleton() {
  return (
    <div className="min-w-0 space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-20 animate-pulse rounded bg-muted" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded bg-muted" />
        <div className="h-3 w-48 animate-pulse rounded bg-muted" />
      </div>
      <Card>
        <CardHeader className="space-y-2 px-5 pb-2 pt-5">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
        </CardHeader>
        <CardContent className="space-y-4 px-5 pb-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-md border border-border bg-muted/20" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
