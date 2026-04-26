interface PlaceholderProps {
  title: string
  description?: string
}

export function Placeholder({ title, description }: PlaceholderProps) {
  return (
    <section className="rounded-lg border border-border bg-card p-10">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Compass
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-foreground">
        {title} — coming soon
      </h1>
      {description ? (
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
    </section>
  )
}
