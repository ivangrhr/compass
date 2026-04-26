/**
 * Compass database types.
 *
 * These mirror the Supabase schema. The fully-generated `Database` type
 * (via `supabase gen types typescript`) will replace the hand-written
 * shapes once the schema stabilizes, but the domain types below are what
 * the app code should use day-to-day.
 */

export type Role = "ceo" | "manager" | "employee"

export type PriorityStatus = "done" | "partial" | "not_done"

export interface Company {
  id: string
  name: string
  created_at: string
}

export interface Profile {
  id: string
  company_id: string
  manager_id: string | null
  full_name: string
  email: string
  role: Role
  created_at: string
}

export interface Priority {
  id: string
  profile_id: string
  company_id: string
  week_start: string
  position: number
  title: string
  description: string | null
  status: PriorityStatus | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface Invite {
  id: string
  company_id: string
  email: string | null
  role: Role
  token: string
  created_by: string
  expires_at: string
  accepted_at: string | null
  created_at: string
}

/**
 * Shape consumed by `createClient<Database>()`. We keep this minimal for
 * Day 1 — the goal is just to thread types through `supabase` without the
 * untyped `any` fallback. We'll regenerate this once the schema is final.
 */
export interface Database {
  public: {
    Tables: {
      companies: {
        Row: Company
        Insert: Omit<Company, "id" | "created_at"> & { id?: string }
        Update: Partial<Company>
      }
      profiles: {
        Row: Profile
        Insert: Omit<Profile, "created_at"> & { created_at?: string }
        Update: Partial<Profile>
      }
      priorities: {
        Row: Priority
        Insert: Omit<Priority, "id" | "created_at" | "updated_at"> & {
          id?: string
        }
        Update: Partial<Priority>
      }
      invites: {
        Row: Invite
        Insert: Omit<Invite, "id" | "created_at"> & { id?: string }
        Update: Partial<Invite>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      role: Role
      priority_status: PriorityStatus
    }
  }
}
