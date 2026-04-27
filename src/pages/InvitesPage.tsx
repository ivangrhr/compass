import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toastError, toastSuccess } from "@/lib/toast"
import { Copy, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { RoleBadge } from "@/components/RoleBadge"
import { useProfile } from "@/hooks/useProfile"
import { supabase } from "@/lib/supabase"
import { createInvite, revokeInvite } from "@/lib/onboarding"
import type { Invite, InviteRole, Profile } from "@/types/database"

const EXPIRY_OPTIONS = [
  { value: "1", label: "1 day" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
] as const

type ExpiryValue = (typeof EXPIRY_OPTIONS)[number]["value"]

const NO_MANAGER_VALUE = "__none__"

interface ActiveInviteRow extends Invite {
  manager_name: string | null
}

export default function InvitesPage() {
  const { profile } = useProfile()

  if (!profile) return null

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Compass
        </p>
        <h1 className="text-2xl font-semibold">Team invites</h1>
        <p className="text-sm text-muted-foreground">
          Generate codes to invite new team members.
        </p>
      </header>

      <CreateInviteCard profile={profile} />
      <ActiveInvitesCard profile={profile} />
    </div>
  )
}

interface SectionProps {
  profile: Profile
}

function CreateInviteCard({ profile }: SectionProps) {
  const queryClient = useQueryClient()
  const isCeo = profile.role === "ceo"

  // Managers can only invite employees under themselves. CEOs can invite
  // managers (no manager_id required) or employees under any manager/CEO.
  const [role, setRole] = useState<InviteRole>("employee")
  const [managerSelection, setManagerSelection] = useState<string>(profile.id)
  const [expiry, setExpiry] = useState<ExpiryValue>("7")

  const [generated, setGenerated] = useState<{
    code: string
    expiresAt: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const eligibleManagersQuery = useQuery({
    queryKey: ["company-managers", profile.company_id],
    enabled: isCeo,
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from("profiles")
        .select("id, full_name, role")
        .eq("company_id", profile.company_id)
        .in("role", ["manager", "ceo"])
        .order("full_name", { ascending: true })
      if (queryError) throw queryError
      return (data ?? []) as Pick<Profile, "id" | "full_name" | "role">[]
    },
  })

  const mutation = useMutation({
    mutationFn: async () => {
      const managerId = pickManagerId({
        role,
        isCeo,
        managerSelection,
        selfId: profile.id,
      })
      return createInvite(
        role,
        managerId,
        Number(expiry),
        profile.company_id,
        profile.id,
      )
    },
    onSuccess: (result) => {
      setGenerated(result)
      setError(null)
      queryClient.invalidateQueries({ queryKey: ["active-invites"] })
    },
    onError: (e: unknown) => {
      setError(e instanceof Error ? e.message : "Could not create invite.")
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Create an invite</CardTitle>
        <CardDescription>
          {isCeo
            ? "Invite a manager or an employee."
            : "Invite an employee. They'll report to you."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="invite-role">Role</Label>
            <Select
              value={role}
              onValueChange={(value) => {
                const next = value as InviteRole
                setRole(next)
                if (next === "manager") {
                  // Managers don't have a manager_id (they report to a CEO,
                  // but that's not modeled in the column).
                  setManagerSelection(NO_MANAGER_VALUE)
                } else {
                  setManagerSelection(profile.id)
                }
              }}
            >
              <SelectTrigger id="invite-role" className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="employee">Employee</SelectItem>
                {isCeo ? <SelectItem value="manager">Manager</SelectItem> : null}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-expiry">Expires</Label>
            <Select
              value={expiry}
              onValueChange={(v) => setExpiry(v as ExpiryValue)}
            >
              <SelectTrigger id="invite-expiry" className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPIRY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {role === "employee" ? (
          isCeo ? (
            <div className="space-y-1.5">
              <Label htmlFor="invite-manager">Their manager</Label>
              <Select
                value={managerSelection}
                onValueChange={setManagerSelection}
                disabled={eligibleManagersQuery.isLoading}
              >
                <SelectTrigger id="invite-manager" className="w-full min-w-0">
                  <SelectValue placeholder="Choose a manager" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_MANAGER_VALUE}>No manager</SelectItem>
                  {(eligibleManagersQuery.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name}
                      {p.id === profile.id ? " (you)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              You will be their manager.
            </div>
          )
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div>
          <Button
            className="w-full min-h-11 sm:w-auto"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating
              </>
            ) : (
              "Generate invite"
            )}
          </Button>
        </div>

        {generated ? (
          <GeneratedInviteBlock
            code={generated.code}
            expiresAt={generated.expiresAt}
          />
        ) : null}
      </CardContent>
    </Card>
  )
}

interface GeneratedInviteBlockProps {
  code: string
  expiresAt: string
}

function GeneratedInviteBlock({
  code,
  expiresAt,
}: GeneratedInviteBlockProps) {
  const expiresOn = new Date(expiresAt)
  const link = `${window.location.origin}/onboarding?code=${code}`

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toastSuccess("Code copied")
    } catch {
      toastError("Couldn't copy. Select and copy manually.")
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toastSuccess("Invite link copied")
    } catch {
      toastError("Couldn't copy. Select and copy manually.")
    }
  }

  return (
    <div className="rounded-md border-2 border-primary/40 bg-primary/5 p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-primary/80">
        Invite ready
      </p>
      <p className="mt-3 select-all break-all font-mono text-xl font-semibold tracking-widest text-foreground sm:text-2xl">
        {code}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          onClick={copyCode}
          aria-label="Copy invite code to clipboard"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy code
        </Button>
        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          variant="outline"
          onClick={copyLink}
          aria-label="Copy invite link to clipboard"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy invite link
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        This code can only be used once and expires{" "}
        <span className="font-medium text-foreground">
          {expiresOn.toLocaleString()}
        </span>
        .
      </p>
    </div>
  )
}

function ActiveInvitesCard({ profile }: SectionProps) {
  const queryClient = useQueryClient()

  const invitesQuery = useQuery<ActiveInviteRow[], Error>({
    queryKey: ["active-invites", profile.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invites")
        .select(
          "id, code, company_id, role, manager_id, created_by, used_by, expires_at, created_at, manager:profiles!invites_manager_id_fkey ( full_name )",
        )
        .eq("created_by", profile.id)
        .is("used_by", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })

      if (error) throw error

      return (data ?? []).map((row) => {
        const manager = (row as unknown as { manager: { full_name: string } | null })
          .manager
        const { manager: _strip, ...rest } = row as unknown as ActiveInviteRow & {
          manager?: { full_name: string } | null
        }
        return {
          ...(rest as ActiveInviteRow),
          manager_name: manager?.full_name ?? null,
        }
      })
    },
  })

  const revokeMutation = useMutation({
    mutationFn: revokeInvite,
    onSuccess: () => {
      toastSuccess("Invite revoked")
      queryClient.invalidateQueries({ queryKey: ["active-invites"] })
    },
    onError: (e: unknown) => {
      toastError(e instanceof Error ? e.message : "Could not revoke invite.")
    },
  })

  const rows = invitesQuery.data ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Active invites</CardTitle>
        <CardDescription>
          Codes you&apos;ve generated that haven&apos;t been used yet.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {invitesQuery.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active invites. Generate one above.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <ActiveInviteRowItem
                key={row.id}
                row={row}
                onRevoke={() => revokeMutation.mutate(row.id)}
                revoking={
                  revokeMutation.isPending &&
                  revokeMutation.variables === row.id
                }
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

interface ActiveInviteRowItemProps {
  row: ActiveInviteRow
  onRevoke: () => void
  revoking: boolean
}

function ActiveInviteRowItem({
  row,
  onRevoke,
  revoking,
}: ActiveInviteRowItemProps) {
  const expiresIn = useMemo(() => formatExpiresIn(row.expires_at), [
    row.expires_at,
  ])

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <code
          title={row.code}
          className="rounded border border-border bg-muted/60 px-2 py-1 font-mono text-xs tracking-wider"
        >
          {truncateCode(row.code)}
        </code>
        <RoleBadge role={row.role} />
        <span className="text-xs text-muted-foreground">
          Manager:{" "}
          <span className="font-medium text-foreground">
            {row.manager_name ?? "—"}
          </span>
        </span>
        <Badge variant="outline" className="text-xs">
          {expiresIn}
        </Badge>
      </div>
      <Button
        variant="ghost"
        className="min-h-11 shrink-0"
        onClick={onRevoke}
        disabled={revoking}
        aria-label={`Revoke invite ${truncateCode(row.code)}`}
      >
        {revoking ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Trash2 className="h-4 w-4" aria-hidden />
        )}
        Revoke
      </Button>
    </li>
  )
}

function truncateCode(code: string): string {
  if (code.length <= 6) return code
  return `${code.slice(0, 4)}…${code.slice(-2)}`
}

function formatExpiresIn(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return "expired"
  const days = Math.floor(ms / (1000 * 60 * 60 * 24))
  if (days >= 1) return `expires in ${days} day${days === 1 ? "" : "s"}`
  const hours = Math.floor(ms / (1000 * 60 * 60))
  if (hours >= 1) return `expires in ${hours} hr${hours === 1 ? "" : "s"}`
  const minutes = Math.max(1, Math.floor(ms / (1000 * 60)))
  return `expires in ${minutes} min`
}

interface PickManagerArgs {
  role: InviteRole
  isCeo: boolean
  managerSelection: string
  selfId: string
}

function pickManagerId({
  role,
  isCeo,
  managerSelection,
  selfId,
}: PickManagerArgs): string | null {
  if (role === "manager") return null
  // Employee:
  if (!isCeo) return selfId
  if (managerSelection === NO_MANAGER_VALUE) return null
  return managerSelection
}
