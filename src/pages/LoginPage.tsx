import { useEffect, useState, type FormEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Compass, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/hooks/useAuth"
import { isEmailNotConfirmedError } from "@/lib/authErrors"
import { toastError, toastSuccess } from "@/lib/toast"

const RESEND_COOLDOWN_SEC = 60

interface LocationState {
  from?: string
}

export default function LoginPage() {
  const { signIn, resendSignupConfirmation } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const fallbackTarget =
    (location.state as LocationState | null)?.from ?? "/dashboard"

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resendBusy, setResendBusy] = useState(false)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const id = window.setTimeout(
      () => setResendCooldown((c) => Math.max(0, c - 1)),
      1000,
    )
    return () => window.clearTimeout(id)
  }, [resendCooldown])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    const { error: signInError } = await signIn(email, password)
    setSubmitting(false)

    if (signInError) {
      setError(signInError)
      return
    }

    navigate(fallbackTarget, { replace: true })
  }

  const showUnconfirmed = error ? isEmailNotConfirmedError(error) : false

  const onResendConfirmation = async () => {
    const trimmed = email.trim()
    if (!trimmed || resendCooldown > 0 || resendBusy) return
    setResendBusy(true)
    const { error: resendErr } = await resendSignupConfirmation(trimmed)
    setResendBusy(false)
    if (resendErr) {
      toastError(resendErr)
      return
    }
    toastSuccess("Confirmation email sent")
    setResendCooldown(RESEND_COOLDOWN_SEC)
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4 py-8 sm:py-12">
      <div className="w-full min-w-0 max-w-sm">
        <div className="mb-8 flex items-center gap-2 text-foreground">
          <Compass className="h-5 w-5 text-primary" aria-hidden />
          <span className="text-base font-semibold tracking-tight">
            Compass
          </span>
        </div>

        <div className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
          <h1 className="text-xl font-semibold">Log in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back. Sign in to continue.
          </p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {showUnconfirmed ? (
                  <div className="space-y-3 text-left">
                    <p className="font-medium text-destructive">
                      Please confirm your email before logging in.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      disabled={
                        !email.trim() || resendCooldown > 0 || resendBusy
                      }
                      onClick={onResendConfirmation}
                    >
                      {resendBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Sending…
                        </>
                      ) : resendCooldown > 0 ? (
                        `Resend in ${resendCooldown}s`
                      ) : (
                        "Resend confirmation email"
                      )}
                    </Button>
                  </div>
                ) : (
                  error
                )}
              </div>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={submitting || !email || !password}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in
                </>
              ) : (
                "Log in"
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              to="/signup"
              className="font-medium text-primary hover:underline"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
