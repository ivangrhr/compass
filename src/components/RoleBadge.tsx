import { Badge } from "@/components/ui/badge"
import type { Role } from "@/types/database"

const LABEL: Record<Role, string> = {
  ceo: "CEO",
  manager: "Manager",
  employee: "Employee",
}

interface RoleBadgeProps {
  role: Role
  className?: string
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  return (
    <Badge variant={role} className={className}>
      {LABEL[role]}
    </Badge>
  )
}
