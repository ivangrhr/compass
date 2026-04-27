import { useEffect, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Compass, Loader2, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/hooks/useAuth"
import { toastError, toastSuccess } from "@/lib/toast"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const RESEND_COOLDOWN_SEC = 60

interface FieldErrors {
  fullName?: string
  email?: string
  password?: string
  confirm?: string
}

export default function SignupPage() {
  const { signUp, resendSignupConfirmation } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [checkEmailFor, setCheckEmailFor] = useState<string | null>(null)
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

  const validate = (): FieldErrors => {
    const next: FieldErrors = {}
    if (!fullName.trim()) next.fullName = "Full name is required."
    if (!EMAIL_RE.test(email)) next.email = "Enter a valid email."
    if (password.length < 8)
      next.password = "Password must be at least 8 characters."
    if (password !== confirm) next.confirm = "Passwords don't match."
    return next
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    const result = await signUp(email, password, fullName.trim())
    setSubmitting(false)

    if (result.error) {
      setServerError(result.error)
      return
    }

    if (result.needsEmailConfirmation) {
      setCheckEmailFor(email.trim())
      setResendCooldown(0)
      return
    }

    if (result.needsOnboarding) {
      navigate("/onboarding", { replace: true })
    }
  }

  const onResend = async () => {
    if (!checkEmailFor || resendCooldown > 0 || resendBusy) return
    setResendBusy(true)
    const { error } = await resendSignupConfirmation(checkEmailFor)
    setResendBusy(false)
    if (error) {
      toastError(error)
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
          {checkEmailFor ? (
            <CheckEmailCard
              email={checkEmailFor}
              resendCooldown={resendCooldown}
              onResend={onResend}
              resendBusy={resendBusy}
            />
          ) : (
            <>
              <h1 className="text-xl font-semibold">Create your account</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                We&apos;ll set up your company in the next step.
              </p>

              <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    autoComplete="name"
                    inputMode="text"
                    autoCapitalize="words"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={submitting}
                    aria-invalid={!!fieldErrors.fullName}
                  />
                  {fieldErrors.fullName ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.fullName}
                    </p>
                  ) : null}
                </div>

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
                    aria-invalid={!!fieldErrors.email}
                  />
                  {fieldErrors.email ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    aria-invalid={!!fieldErrors.password}
                  />
                  {fieldErrors.password ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.password}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      At least 8 characters.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirm">Confirm password</Label>
                  <Input
                    id="confirm"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    disabled={submitting}
                    aria-invalid={!!fieldErrors.confirm}
                  />
                  {fieldErrors.confirm ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.confirm}
                    </p>
                  ) : null}
                </div>

                {serverError ? (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                  >
                    {serverError}
                  </div>
                ) : null}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating account
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="font-medium text-primary hover:underline"
                >
                  Log in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function CheckEmailCard({
  email,
  resendCooldown,
  onResend,
  resendBusy,
}: {
  email: string
  resendCooldown: number
  onResend: () => void
  resendBusy: boolean
}) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Mail className="h-8 w-8" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-foreground">
        Check your email
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        We sent a confirmation link to{" "}
        <span className="font-medium text-foreground">{email}</span>. Click it
        to activate your account.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        The link will expire in 24 hours.
      </p>
      <p className="mt-6 text-xs text-muted-foreground">
        After confirming, you can close this tab or{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          go to log in
        </Link>
        .
      </p>
      <div className="mt-6">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={resendCooldown > 0 || resendBusy}
          onClick={onResend}
        >
          {resendBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending…
            </>
          ) : resendCooldown > 0 ? (
            `Resend available in ${resendCooldown}s`
          ) : (
            "Resend confirmation email"
          )}
        </Button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Didn&apos;t receive it? Check your spam folder, or contact support.
      </p>
    </div>
  )
}
