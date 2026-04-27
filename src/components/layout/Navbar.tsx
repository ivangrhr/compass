import { useState } from "react"
import { NavLink, useNavigate } from "react-router-dom"
import { Compass, LogOut, Menu, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { RoleBadge } from "@/components/RoleBadge"
import { useAuth } from "@/hooks/useAuth"
import { useProfile } from "@/hooks/useProfile"
import type { Role } from "@/types/database"

interface NavLinkConfig {
  to: string
  label: string
  /** Roles that should see this link. Undefined = visible to everyone with a profile. */
  roles?: Role[]
}

const NAV_LINKS: NavLinkConfig[] = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/this-week", label: "This week" },
  { to: "/history", label: "History" },
  { to: "/team", label: "Team", roles: ["manager", "ceo"] },
  { to: "/company", label: "Company", roles: ["ceo"] },
  { to: "/invites", label: "Invites", roles: ["manager", "ceo"] },
]

function visibleLinks(role: Role | undefined): NavLinkConfig[] {
  if (!role) return []
  return NAV_LINKS.filter((link) => !link.roles || link.roles.includes(role))
}

export function Navbar() {
  const { profile } = useProfile()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const links = visibleLinks(profile?.role)

  const handleSignOut = async () => {
    setMobileOpen(false)
    await signOut()
    navigate("/login", { replace: true })
  }

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <NavLink
          to={profile ? "/dashboard" : "/"}
          className="flex items-center gap-2 text-foreground"
          aria-label="Compass home"
        >
          <Compass className="h-5 w-5 text-primary" aria-hidden />
          <span className="text-base font-semibold tracking-tight">
            Compass
          </span>
        </NavLink>

        <nav className="hidden min-w-0 items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                  isActive && "bg-primary/10 text-primary",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-3 md:flex">
          {profile ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-foreground">
                  {profile.full_name}
                </span>
                <RoleBadge role={profile.role} />
              </div>
              <Button variant="ghost" onClick={handleSignOut} aria-label="Log out">
                <LogOut className="h-4 w-4" aria-hidden />
                Log out
              </Button>
            </>
          ) : null}
        </div>

        <button
          type="button"
          className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-background md:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-6">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
                    isActive && "bg-primary/10 text-primary",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}

            {profile ? (
              <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-foreground">
                    {profile.full_name}
                  </span>
                  <RoleBadge role={profile.role} />
                </div>
                <Button variant="ghost" onClick={handleSignOut} aria-label="Log out">
                  <LogOut className="h-4 w-4" aria-hidden />
                  Log out
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  )
}
