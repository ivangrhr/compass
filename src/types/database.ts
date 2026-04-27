/**
 * Compass database types — matches the live Supabase schema (5 tables).
 *
 * NOTE: types in this file are written as `type` aliases (not `interface`)
 * because @supabase/postgrest-js's GenericTable constraint requires
 * Row/Insert/Update to extend `Record<string, unknown>`. TypeScript
 * interfaces are "open" and don't satisfy that constraint, while type
 * aliases on object literals do — that's also why Supabase's own type
 * generator emits `type` aliases.
 */

export type Role = "ceo" | "manager" | "employee"

/** invites.role is restricted to manager/employee only — CEOs aren't invited. */
export type InviteRole = Exclude<Role, "ceo">

export type CompletionStatus = "done" | "partial" | "not_done"

export type PrioritySlot = 1 | 2 | 3

export type Company = {
  id: string
  name: string
  timezone: string
  created_at: string
}

export type Profile = {
  id: string
  company_id: string
  role: Role
  manager_id: string | null
  full_name: string
  email: string
  /** When false, cron and test endpoints skip reminder emails for this profile. */
  email_reminders_enabled: boolean
  created_at: string
}

export type Invite = {
  id: string
  code: string
  company_id: string
  role: InviteRole
  manager_id: string | null
  created_by: string
  used_by: string | null
  expires_at: string
  created_at: string
}

export type Priority = {
  id: string
  user_id: string
  company_id: string
  /** ISO date (YYYY-MM-DD) of the Monday this priority belongs to. */
  week_start: string
  slot: PrioritySlot
  title: string
  description: string | null
  created_at: string
}

export type Completion = {
  priority_id: string
  status: CompletionStatus
  reason: string | null
  completed_at: string
}

/**
 * Shape consumed by `createClient<Database>()`. Mirrors what
 * `supabase gen types typescript` would emit, hand-written for the early
 * build phase.
 */
export type Database = {
  public: {
    Tables: {
      companies: {
        Row: Company
        Insert: {
          id?: string
          name: string
          timezone?: string
          created_at?: string
        }
        Update: Partial<Company>
        Relationships: []
      }
      profiles: {
        Row: Profile
        Insert: {
          id: string
          company_id: string
          role: Role
          manager_id?: string | null
          full_name: string
          email: string
          email_reminders_enabled?: boolean
          created_at?: string
        }
        Update: Partial<Profile>
        Relationships: []
      }
      invites: {
        Row: Invite
        Insert: {
          id?: string
          code: string
          company_id: string
          role: InviteRole
          manager_id?: string | null
          created_by: string
          used_by?: string | null
          expires_at: string
          created_at?: string
        }
        Update: Partial<Invite>
        Relationships: []
      }
      priorities: {
        Row: Priority
        Insert: {
          id?: string
          user_id: string
          company_id: string
          week_start: string
          slot: PrioritySlot
          title: string
          description?: string | null
          created_at?: string
        }
        Update: Partial<Priority>
        Relationships: [
          {
            foreignKeyName: "completions_priority_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "completions"
            referencedColumns: ["priority_id"]
          },
        ]
      }
      completions: {
        Row: Completion
        Insert: {
          priority_id: string
          status: CompletionStatus
          reason?: string | null
          completed_at?: string
        }
        Update: Partial<Completion>
        Relationships: []
      }
    }
    Views: { [K in never]: never }
    Functions: {
      user_company_id: { Args: Record<string, never>; Returns: string }
      user_role: { Args: Record<string, never>; Returns: Role }
      is_my_report: {
        Args: { target_user_id: string }
        Returns: boolean
      }
      lookup_invite: {
        Args: { invite_code: string }
        Returns: {
          id: string
          company_id: string
          company_name: string
          role: InviteRole
          manager_id: string | null
          manager_name: string | null
          expires_at: string
        }[]
      }
      accept_invite_and_create_profile: {
        Args: {
          invite_code: string
          user_full_name: string
          user_email: string
        }
        Returns: string
      }
    }
    Enums: Record<string, never>
  }
}
