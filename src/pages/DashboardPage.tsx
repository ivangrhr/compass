import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Compass
        </p>
        <h1 className="mt-1 text-2xl font-semibold">Dashboard</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Coming soon — role-aware home for CEOs, managers, and employees.
          We’ll wire this up after auth and onboarding land.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Priorities this week</CardDescription>
            <CardTitle className="text-3xl tabular-nums">—</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Set on Monday.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Marked done last week</CardDescription>
            <CardTitle className="text-3xl tabular-nums">—</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Reviewed on Friday.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Reports submitting</CardDescription>
            <CardTitle className="text-3xl tabular-nums">—</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Manager + CEO only.
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <Button>Set this week’s priorities</Button>
        <Button variant="outline">View history</Button>
      </div>
    </div>
  )
}
