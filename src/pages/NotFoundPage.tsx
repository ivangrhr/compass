import { Link } from "react-router-dom"

export default function NotFoundPage() {
  return (
    <section className="rounded-lg border border-border bg-card p-10 text-center">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        The page you’re looking for doesn’t exist (yet).
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-block text-sm font-medium text-primary hover:underline"
      >
        Back to dashboard
      </Link>
    </section>
  )
}
