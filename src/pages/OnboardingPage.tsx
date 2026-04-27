import { useEffect, useMemo, useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import {
  Building2,
  Check,
  Compass,
  Loader2,
  LogOut,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { RoleBadge } from "@/components/RoleBadge"
import { cn } from "@/lib/utils"
import {
  acceptInvite,
  createCompanyAndProfile,
  lookupInvite,
  type InviteLookup,
} from "@/lib/onboarding"
import { useAuth } from "@/hooks/useAuth"

type Path = "create" | "join"

const TIMEZONE_OPTIONS = [
  "Europe/Sofia",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Madrid",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
] as const

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

export default function OnboardingPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const prefilledCode = searchParams.get("code") ?? ""
  const [path, setPath] = useState<Path | null>(prefilledCode ? "join" : null)

  const fullName =
    (user?.user_metadata?.full_name as string | undefined) ??
    user?.email ??
    ""
  const email = user?.email ?? ""

  const handleSignOut = async () => {
    await signOut()
    navigate("/login", { replace: true })
  }

  const onComplete = async () => {
    // Wait for the profile + company queries to be back from the server
    // before navigating, otherwise <ProtectedRoute> sees hasProfile=false
    // for one render and bounces us back to /onboarding.
    await queryClient.invalidateQueries({ queryKey: ["profile"] })
    await queryClient.invalidateQueries({ queryKey: ["company"] })
    await queryClient.refetchQueries({ queryKey: ["profile"] })
    navigate("/dashboard", { replace: true })
  }

  return (
    <div className="mx-auto min-w-0 max-w-3xl space-y-8">
      <header className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Compass className="h-3.5 w-3.5 text-primary" aria-hidden /> Compass
        </p>
        <h1 className="text-2xl font-semibold">Welcome to Compass</h1>
        <p className="text-sm text-muted-foreground">
          Let&apos;s get you set up. Are you starting a new company, or
          joining an existing one?
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <PathCard
          icon={Building2}
          title="Start a new company"
          description="Create your workspace and invite your team. You'll be the CEO."
          selected={path === "create"}
          onClick={() => {
            setPath("create")
            // Clear ?code= so the join form doesn't auto-show on a re-pick.
            if (searchParams.has("code")) {
              const next = new URLSearchParams(searchParams)
              next.delete("code")
              setSearchParams(next, { replace: true })
            }
          }}
        />
        <PathCard
          icon={Users}
          title="Join an existing company"
          description="Use an invite code from your team."
          selected={path === "join"}
          onClick={() => setPath("join")}
        />
      </div>

      {path === "create" ? (
        <CreateCompanyForm
          fullName={fullName}
          email={email}
          onComplete={onComplete}
        />
      ) : null}

      {path === "join" ? (
        <AcceptInviteForm
          fullName={fullName}
          email={email}
          prefilledCode={prefilledCode}
          onComplete={onComplete}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
        <span className="min-w-0 break-words">
          Signed in as{" "}
          <span className="font-medium text-foreground">{email}</span>
        </span>
        <Button variant="ghost" className="shrink-0" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" aria-hidden />
          Log out
        </Button>
      </div>
    </div>
  )
}

interface PathCardProps {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  title: string
  description: string
  selected: boolean
  onClick: () => void
}

function PathCard({
  icon: Icon,
  title,
  description,
  selected,
  onClick,
}: PathCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "group relative w-full rounded-lg border bg-card p-6 text-left shadow-sm transition-colors",
        "hover:border-primary/40 hover:bg-secondary/40",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected
          ? "border-primary ring-1 ring-primary/40"
          : "border-border",
      )}
    >
      <div
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary transition-colors",
          selected && "bg-primary/15",
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      {selected ? (
        <Check
          className="absolute right-4 top-4 h-4 w-4 text-primary"
          aria-hidden
        />
      ) : null}
    </button>
  )
}

interface CreateCompanyFormProps {
  fullName: string
  email: string
  onComplete: () => Promise<void>
}

function CreateCompanyForm({
  fullName,
  email,
  onComplete,
}: CreateCompanyFormProps) {
  const browserTz = useMemo(detectBrowserTimezone, [])
  const initialTz = TIMEZONE_OPTIONS.includes(
    browserTz as (typeof TIMEZONE_OPTIONS)[number],
  )
    ? browserTz
    : "UTC"

  const [companyName, setCompanyName] = useState("")
  const [timezone, setTimezone] = useState<string>(initialTz)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const trimmed = companyName.trim()
  const nameInvalid = trimmed.length > 0 && (trimmed.length < 2 || trimmed.length > 60)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    if (trimmed.length < 2 || trimmed.length > 60) {
      setError("Company name must be 2–60 characters.")
      return
    }

    setSubmitting(true)
    try {
      await createCompanyAndProfile(trimmed, timezone, fullName, email)
      await onComplete()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.")
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Create your company</CardTitle>
        <CardDescription>
          You&apos;ll be the CEO of this workspace. You can invite your team
          afterwards from the Invites page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="companyName">Company name</Label>
            <Input
              id="companyName"
              name="companyName"
              required
              maxLength={60}
              inputMode="text"
              autoCapitalize="words"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Inc."
              disabled={submitting}
              aria-invalid={nameInvalid}
            />
            {nameInvalid ? (
              <p className="text-xs text-destructive">
                Company name must be 2–60 characters.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="timezone">Timezone</Label>
            <Select
              value={timezone}
              onValueChange={setTimezone}
              disabled={submitting}
            >
              <SelectTrigger id="timezone" aria-label="Timezone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Used for the Monday/Friday weekly cadence. Detected:{" "}
              <span className="font-medium text-foreground">{browserTz}</span>
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          ) : null}

          <Button type="submit" disabled={submitting || trimmed.length < 2}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating
              </>
            ) : (
              "Create Company"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

interface AcceptInviteFormProps {
  fullName: string
  email: string
  prefilledCode: string
  onComplete: () => Promise<void>
}

function AcceptInviteForm({
  fullName,
  email,
  prefilledCode,
  onComplete,
}: AcceptInviteFormProps) {
  const [code, setCode] = useState(prefilledCode)
  const [preview, setPreview] = useState<InviteLookup | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [looking, setLooking] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Debounced lookup whenever `code` changes.
  useEffect(() => {
    setSubmitError(null)
    const trimmed = code.trim()
    if (trimmed.length < 4) {
      setPreview(null)
      setPreviewError(null)
      return
    }

    let cancelled = false
    setLooking(true)
    const timer = setTimeout(async () => {
      try {
        const result = await lookupInvite(trimmed)
        if (cancelled) return
        if (!result) {
          setPreview(null)
          setPreviewError("That invite code isn't valid or has expired.")
        } else {
          setPreview(result)
          setPreviewError(null)
        }
      } catch (e) {
        if (cancelled) return
        setPreview(null)
        setPreviewError(
          e instanceof Error ? e.message : "Could not check that code.",
        )
      } finally {
        if (!cancelled) setLooking(false)
      }
    }, 250)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [code])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!preview) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await acceptInvite(code.trim(), fullName, email)
      await onComplete()
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : "Could not accept that invite.",
      )
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Use an invite code</CardTitle>
        <CardDescription>
          Paste the code you received from your manager or CEO.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="inviteCode">Invite code</Label>
            <Input
              id="inviteCode"
              name="inviteCode"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="characters"
              inputMode="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. K3D8ZQF7XR"
              disabled={submitting}
              className="font-mono tracking-widest"
              aria-invalid={!!previewError}
            />
            {looking ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Checking code
              </p>
            ) : previewError ? (
              <p className="text-xs text-destructive">{previewError}</p>
            ) : null}
          </div>

          {preview ? (
            <div className="rounded-md border border-primary/30 bg-primary/5 p-4">
              <p className="text-sm text-foreground">
                You&apos;re joining{" "}
                <span className="font-semibold">{preview.company_name}</span>{" "}
                as{" "}
                <RoleBadge role={preview.role} className="ml-0.5" />
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {preview.manager_name
                  ? `Your manager will be ${preview.manager_name}.`
                  : "You'll have no manager."}
              </p>
            </div>
          ) : null}

          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </div>
          ) : null}

          <Button
            type="submit"
            disabled={!preview || submitting || looking}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Accepting
              </>
            ) : (
              "Accept Invite"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
