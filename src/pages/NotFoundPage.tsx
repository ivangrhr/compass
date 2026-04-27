import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"

export default function NotFoundPage() {
  return (
    <section className="rounded-lg border border-border bg-card px-6 py-10 text-center sm:p-10">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        The page you’re looking for doesn’t exist (yet).
      </p>
      <Button asChild className="mt-6 min-h-11 w-full max-w-xs">
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </section>
  )
}
