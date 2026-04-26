import { NavLink } from "react-router-dom"
import { Compass } from "lucide-react"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/this-week", label: "This Week" },
  { to: "/history", label: "History" },
  { to: "/team", label: "Team" },
  { to: "/company", label: "Company" },
]

export function Navbar() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-6">
        <NavLink
          to="/"
          className="flex items-center gap-2 text-foreground"
          aria-label="Compass home"
        >
          <Compass className="h-5 w-5 text-primary" aria-hidden />
          <span className="text-base font-semibold tracking-tight">
            Compass
          </span>
        </NavLink>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                  isActive && "bg-secondary text-foreground",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto text-xs text-muted-foreground">
          Day&nbsp;1 scaffold
        </div>
      </div>
    </header>
  )
}
