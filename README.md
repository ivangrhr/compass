# Compass

A multi-user web app for small companies (15–50 people) to declare weekly priorities every Monday and mark completions every Friday. CEOs and managers see dashboards showing what teams committed to and what shipped.

Three roles drive the product:

- **CEO** — sees a company-wide rollup.
- **Manager** — sees their direct reports.
- **Employee** — submits and reviews their own priorities.

The cadence is fixed and simple: every Monday, three priorities go in. Every Friday, each is marked Done / Partial / Not done.

## Monorepo layout

| Path | What it is |
| --- | --- |
| **Repository root** (`./`) | Vite + React frontend (deploy: **Cloudflare Pages**). |
| **`compass-backend/`** | Hono API on **Cloudflare Workers** — cron hooks, server-side jobs, anything that must not run in the browser (uses Supabase **service role** only inside the Worker). |

The frontend still uses the Supabase **anon** key and RLS for normal product traffic. The Worker is optional for local UI work until you point `VITE_HONO_API_BASE_URL` at it.

## Architecture

| Layer | Tech | Notes |
| --- | --- | --- |
| Frontend | Vite + React 19 + TypeScript | This repo root. |
| Styling | Tailwind CSS v4 + shadcn/ui (slate, CSS variables) | Light mode by default. Dark mode toggle in Phase 2. |
| Routing | React Router v6 | See `src/App.tsx`. |
| Server state | TanStack Query | Provider in `src/main.tsx`. |
| Auth + DB | Supabase (`@supabase/supabase-js`) | Frontend reads/writes with anon key + RLS. |
| Backend API | Hono on Cloudflare Workers | `compass-backend/`. `src/lib/api.ts` → `fetchHono()`, `fetchHealth()`, `fetchAuthContextTest()`. |

### Direct vs. Worker

- **Frontend → Supabase**: profiles, priorities, dashboards (RLS).
- **Frontend → Worker** (`VITE_HONO_API_BASE_URL`): authenticated calls attach `Authorization: Bearer <jwt>`. Worker uses **service role** only inside trusted handlers (never returned to the client).
- **Cron → Worker** (Day 10+): scheduled routes / `scheduled()` handler for emails, etc.

## Project structure (frontend)

```
src/
  components/
    ui/         # shadcn/ui components
    layout/     # Navbar, AppShell, …
  pages/        # one file per route
  lib/
    supabase.ts # Supabase browser client
    api.ts      # fetchHono() + helpers for the Worker
    dates.ts    # week-related utilities
    utils.ts    # cn() helper for shadcn
  hooks/
    useAuth.tsx
    useProfile.ts
  types/
    database.ts # Supabase table types
  App.tsx
  main.tsx
```

The path alias `@/*` maps to `src/*` (see `tsconfig.app.json` and `vite.config.ts`).

## Setup

Requires **Node 20+** and npm.

### 1. Frontend (repo root)

```bash
npm install
cp .env.example .env.local
# Edit .env.local: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
# Optional for Worker calls: VITE_HONO_API_BASE_URL=http://localhost:8787
npm run dev
```

Open `http://localhost:5173`.

### 2. Backend (`compass-backend/`)

```bash
cd compass-backend
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars — see “Worker secrets” below (never commit .dev.vars)
npm run dev
```

Worker dev server: **`http://localhost:8787`**.

### Environment variables (frontend)

| Var | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public anon key. |
| `VITE_HONO_API_BASE_URL` | No* | Worker base URL; set for local API (`http://localhost:8787`) or production Worker URL. |

\*Required only if you call `fetchHono()` / `fetchHealth()` / `fetchAuthContextTest()` from the app.

### Worker secrets (local: `.dev.vars`)

Create **`compass-backend/.dev.vars`** (gitignored) as a **real file** — Wrangler reads this path; typing `KEY=value` in the shell only sets shell variables and does **not** fill the file.

Example (edit with your editor, or one-shot from `compass-backend/`):

```bash
cd compass-backend
nano .dev.vars   # or: code .dev.vars
```

File contents (one assignment per line, no `export`):

```bash
SUPABASE_URL=<same as VITE_SUPABASE_URL>
SUPABASE_SERVICE_ROLE_KEY=<Supabase Dashboard → Settings → API → service_role>
RESEND_API_KEY=<Resend API key — stub until Day 10>
# Optional — comma-separated extra CORS origins (localhost is always allowed):
# ALLOWED_ORIGINS=https://your-project.pages.dev
# Early production / previews — allow any Cloudflare Pages host:
# ALLOWED_ORIGINS=https://*.pages.dev
```

**Production** (Cloudflare) — `wrangler` must know which Worker to target. Either **`cd compass-backend`** first, or pass **`--cwd`** from the repo root:

```bash
cd compass-backend

npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put RESEND_API_KEY
# Required once the frontend has a URL (comma-separated exact origins, or wildcard for Pages):
# npx wrangler secret put ALLOWED_ORIGINS
# Example exact: https://compass-abc123.pages.dev,https://app.yourdomain.com
# Example wildcard (any *.pages.dev): https://*.pages.dev
# When prompted, paste the value and press Enter.
```

From the **repository root** (same effect as `cd compass-backend`):

```bash
npx wrangler secret put SUPABASE_URL --cwd compass-backend
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --cwd compass-backend
npx wrangler secret put RESEND_API_KEY --cwd compass-backend
```

If you still see **“Required Worker name missing”**, you are not in a directory where Wrangler can read `wrangler.toml` (and you did not pass `--cwd` / `--config` / `--name`).

Deploy:

```bash
cd compass-backend && npm run deploy
```

Optional **`[vars]`** in `wrangler.toml` for non-secret `ALLOWED_ORIGINS` / `COMPASS_APP_URL` instead of dashboard-only config — see `wrangler.toml` comments.

## Production deploy (Day 12)

**1. GitHub**

- Confirm secrets are **not** tracked: `.env.local`, `compass-backend/.dev.vars`, and `compass-backend/.env` are gitignored (see root `.gitignore` and `compass-backend/.gitignore`).
- Commit and push from the repo root. If you have no remote yet: `git remote add origin git@github.com:YOUR_ORG/compass.git` then `git push -u origin master` (or `main`).

**2. Backend (deploy first)**

```bash
cd compass-backend
npx wrangler login
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ALLOWED_ORIGINS   # e.g. https://*.pages.dev until you have a fixed Pages URL
npm run deploy
```

Note the Worker URL (e.g. `https://compass-backend.<subdomain>.workers.dev`). In the Cloudflare dashboard, set **`COMPASS_APP_URL`** to your eventual Pages URL (for email links) when you know it.

**3. Frontend (Cloudflare Pages)**

In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git** (or **Upload assets**). Use:

| Setting | Value |
| --- | --- |
| Framework preset | **Vite** |
| Root directory | `/` (repository root, if the connected repo is only Compass) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | **20** or newer (set in Environment variables → `NODE_VERSION=20` if needed) |

**Environment variables (Production)** on the Pages project:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Same as local Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase **anon** public key (not service role) |
| `VITE_HONO_API_BASE_URL` | Worker base URL, **no trailing slash**, e.g. `https://compass-backend.your-account.workers.dev` |

Redeploy Pages after changing env vars (or trigger a new build from the dashboard).

**4. Supabase Auth**

In **Authentication → URL Configuration**:

- **Site URL** — your production Pages URL (e.g. `https://compass-xxx.pages.dev` or custom domain).
- **Redirect allow list** — add the same URL plus any path variants you use (`https://compass-xxx.pages.dev/**` is not valid in all Supabase versions; add explicit paths like `/`, `/login`, `/onboarding`, `/dashboard` as needed per [Supabase redirect URL docs](https://supabase.com/docs/guides/auth/redirect-urls)).

**5. Tighten CORS**

Replace `https://*.pages.dev` with your real Pages origin(s) in **`ALLOWED_ORIGINS`** (comma-separated), then redeploy the Worker (`npm run deploy` from `compass-backend/`).

## Quick API checks

```bash
# Health (no auth)
curl -s http://localhost:8787/health

# CORS preflight / response (optional)
curl -sI -H "Origin: http://localhost:5173" http://localhost:8787/health | grep -i access-control

# Auth stub — 401 without JWT
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/test/auth-context
```

From the **browser** (app on `:5173`), with `.env.local` containing `VITE_HONO_API_BASE_URL=http://localhost:8787` and a logged-in session:

```js
import { fetchHealth, fetchAuthContextTest } from "@/lib/api"
await fetchHealth()
await fetchAuthContextTest()
```

## Styling direction

Compass is a serious B2B tool used by CEOs. The aesthetic should signal **trust, clarity, calm** — not athletic / consumer-app energy.

- Light mode default. Dark mode toggle in Phase 2.
- Restrained palette: neutrals (slate / zinc) with one accent.
- Accent: deep indigo (`#4F46E5`) for primary actions and active states.
- Inter (or system stack) for body, semibold for headings.
- Numbers and stats clear but not display-bold — boardroom dashboard feel.
- Desktop-first, mobile-responsive — CEOs review on laptops.
- Use shadcn/ui components throughout (Button, Card, Input, Select, Tabs, …).

## Scripts

**Frontend (root)**

```bash
npm run dev      # Vite dev server
npm run build    # type-check + production build
npm run preview  # serve the production build locally
npm run lint     # ESLint
```

**Backend (`compass-backend/`)**

```bash
npm run dev       # wrangler dev on :8787
npm run deploy    # wrangler deploy
npm run typecheck # tsc --noEmit
```

## Roadmap (high level)

- **Days 1–8** — Auth, priorities, dashboards, polish.
- **Day 9** — Hono Worker scaffold (`compass-backend/`), health + JWT test route, frontend `fetchHono`.
- **Day 10+** — Scheduled email reminders (Resend), cron triggers.
