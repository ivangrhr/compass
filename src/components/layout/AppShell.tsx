import type { ReactNode } from "react"
import { Navbar } from "@/components/layout/Navbar"

interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <Navbar />
      <main className="mx-auto min-w-0 max-w-6xl overflow-x-hidden px-4 py-6 pb-10 sm:px-6 sm:py-10 sm:pb-10">
        {children}
      </main>
    </div>
  )
}
