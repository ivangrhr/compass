# Compass

A multi-user web app for small companies (15–50 people) to declare weekly priorities every Monday and mark completions every Friday. CEOs and managers see dashboards showing what teams committed to and what shipped.

Three roles drive the product:

- **CEO** — sees a company-wide rollup.
- **Manager** — sees their direct reports.
- **Employee** — submits and reviews their own priorities.

The cadence is fixed and simple: every Monday, three priorities go in. Every Friday, each is marked Done / Partial / Not done.

## Architecture

| Layer | Tech | Notes |
| --- | --- | --- |
| Frontend | Vite + React 19 + TypeScript | This repo. |
| Styling | Tailwind CSS v4 + shadcn/ui (slate, CSS variables) | Light mode by default. Dark mode toggle in Phase 2. |
| Routing | React Router v6 | See `src/App.tsx`. |
| Server state | TanStack Query | Provider in `src/main.tsx`. |
| Auth + DB | Supabase (`@supabase/supabase-js`) | Schema exists; RLS policies land in a later milestone. Frontend reads own data + RLS-protected dashboards directly. |
| Backend logic | Hono on Cloudflare Workers | Set up on Day 14. Used for cron jobs (Monday/Friday emails) and complex aggregate queries. The `fetchHono()` wrapper in `src/lib/api.ts` is the placeholder. |

### Direct vs. backend reads

- **Direct from frontend (Supabase)**: own profile, own priorities, dashboards (RLS-protected).
- **Through Hono backend**: cron-triggered work, multi-table rollups that benefit from server-side composition, anything that needs a service-role key.

## Project structure

```
src/
  components/
    ui/         # shadcn/ui components land here
    layout/     # Navbar, AppShell, Placeholder, role-gated layouts (Day 2+)
  pages/        # one file per route
  lib/
    supabase.ts # Supabase client singleton
    api.ts      # fetchHono() wrapper for the (future) Hono backend
    dates.ts    # week-related utilities (filled in alongside priority feature)
    utils.ts    # cn() helper for shadcn
  hooks/
    useAuth.ts    # auth state — stub on Day 1, real on Day 2
    useProfile.ts # current user's profile + role/company — stub on Day 1
  types/
    database.ts # Supabase table types
  App.tsx       # routing
  main.tsx      # providers (BrowserRouter + QueryClientProvider)
```

The path alias `@/*` maps to `src/*` (configured in `tsconfig.json`, `tsconfig.app.json`, and `vite.config.ts`).

## Routes

| Path | Access | Status |
| --- | --- | --- |
| `/` | Public | Redirects to `/dashboard` if logged in, `/login` otherwise. |
| `/login` | Public | Placeholder — Day 2. |
| `/signup` | Public | Placeholder — Day 2. |
| `/onboarding` | Protected | Placeholder — Day 3. Create company OR accept invite. |
| `/dashboard` | Protected | Placeholder. Role-aware home. |
| `/this-week` | Protected | Placeholder. Monday submission / Friday check-in. |
| `/history` | Protected | Placeholder. Own priority history. |
| `/team` | Protected | Placeholder. Manager view of direct reports. |
| `/company` | Protected | Placeholder. CEO view of company-wide rollup. |
| `/invites` | Protected | Placeholder. Manager+ generates invite links. |

> Day 1 does not yet enforce auth. Every "protected" route still renders so we can iterate on UI. Day 2 introduces a `<RequireAuth>` wrapper that redirects unauthenticated users to `/login`.

## Setup

Requires Node 20+ and npm.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# then edit .env.local and fill in your Supabase project URL + anon key

# 3. Run the dev server
npm run dev
```

The dev server prints a `http://localhost:5173` URL. Open it in your browser.

### Environment variables

| Var | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public anon key. Safe to ship to the browser when RLS is enabled. |
| `VITE_HONO_API_BASE_URL` | Day 14 | Base URL of the Hono backend on Cloudflare Workers. |

## Styling direction

Compass is a serious B2B tool used by CEOs. The aesthetic should signal **trust, clarity, calm** — not athletic / consumer-app energy.

- Light mode default. Dark mode toggle in Phase 2.
- Restrained palette: neutrals (slate / zinc) with one accent.
- Accent: deep indigo (`#4F46E5`) for primary actions and active states.
- Inter (or system stack) for body, semibold for headings.
- Numbers and stats clear but not display-bold — boardroom dashboard feel.
- Desktop-first, mobile-responsive — CEOs review on laptops.
- Use shadcn/ui components throughout (Button, Card, Input, Select, Tabs, ...).

## Scripts

```bash
npm run dev      # Vite dev server
npm run build    # type-check + production build
npm run preview  # serve the production build locally
npm run lint     # ESLint
```

## Roadmap (high level)

- **Day 1** — Scaffold (this commit).
- **Day 2** — Real auth (login / signup), `useAuth` and `useProfile` wired to Supabase, `<RequireAuth>` route guard.
- **Day 3** — Onboarding flow (create company OR accept invite).
- **Day 4+** — Priority CRUD, week selectors, dashboards.
- **Day 14** — Hono on Cloudflare Workers for cron jobs and aggregate queries.
