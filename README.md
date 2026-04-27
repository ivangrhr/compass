# Compass

**[Repository](https://github.com/ivangrhr/compass)** · Multi-user weekly priorities for small companies — built as a portfolio-grade full-stack product.

---

## At a glance (for hiring managers)

**Problem:** In small teams (roughly 15–50 people), weekly intent is often invisible. Everyone is busy, priorities drift, and leaders only discover misalignment after deadlines slip.

**What Compass does:** Each person declares **three priorities every week** and later records **how each one went** (Done / Partial / Not done). **Managers** see their direct reports; **CEOs** see company-wide submission and completion health. The product enforces a simple cadence instead of another generic task list.

**Why it matters:** It’s a thin workflow with a clear accountability loop — easy to explain in a stand-up, credible as a B2B internal tool, and technically interesting under the hood (auth, row-level security, role-based dashboards, scheduled email, edge deployment).

**Roles:** CEO (company rollup) · Manager (team view) · Employee (own week + history).

---

## What’s in the box (for engineers)

| Area | Highlights |
| --- | --- |
| **Auth & onboarding** | Supabase Auth; create-company vs. invite-code paths; profile + company timezone. |
| **This week** | Seven UI states driven by company timezone (submission window, check-in window, locked/missed, etc.). |
| **History** | Personal archive, streaks, Recharts trends. |
| **Manager / CEO** | Team and company dashboards, week selector, invite flow. |
| **Backend** | Hono on **Cloudflare Workers** — JWT validation, **Resend** email reminders, hourly **cron**, `reminder_log` dedupe, admin test routes. |
| **Mobile** | Responsive layout, touch targets, PWA-oriented meta tags. |
| **Deploy** | Frontend → **Cloudflare Pages**; API + cron → **Workers** (see [Production deploy](#production-deploy-day-12)). |

---

## Architecture

High-level data flow: the **browser** talks to **Supabase** for almost all product data (anon key + **RLS**). The **Worker** is used for operations that must not run in the client (service role, secrets, scheduled sends).

```mermaid
flowchart LR
  subgraph Browser["Browser — Vite + React + TanStack Query"]
    App["Compass UI"]
  end

  subgraph Supabase["Supabase"]
    Auth["GoTrue / JWT"]
    PG[("Postgres + RLS")]
  end

  subgraph Worker["Cloudflare Worker — Hono"]
    HTTP["HTTP routes\n(admin, health, tests)"]
    Cron["scheduled()\ncron"]
    SR["Service role\n(server only)"]
  end

  Resend["Resend\n(email API)"]

  App -->|"anon + session"| Auth
  App -->|"CRUD / RPC"| PG
  App -->|"Bearer JWT"| HTTP
  HTTP --> SR
  SR --> PG
  Cron --> SR
  Cron --> Resend
```

**Trust boundary:** The service role key never ships to the browser — only the Worker (and local Wrangler) hold it.

---

## Tech choices (and why)

| Choice | Rationale |
| --- | --- |
| **Supabase (Postgres + Auth + RLS)** | One managed place for auth, data, and **row-level security** so employees only see their rows while leaders see aggregates within policy. Fits a multi-tenant “company” model without hand-rolling auth APIs. |
| **Vite + React 19 + TypeScript** | Fast dev feedback, strong hiring-market familiarity, strict typing for domain models (weeks, roles, completions). |
| **TanStack Query** | Cache and refetch for dashboard-heavy reads; keeps server state predictable when invalidating after mutations. |
| **Tailwind v4 + shadcn-style UI** | Consistent design tokens, accessible primitives, quick iteration for a serious B2B look (calm neutrals + indigo accent). |
| **Cloudflare Workers + Hono** | **Edge** HTTP for low-latency API; **native cron** for reminder batches without running a separate scheduler VM. |
| **Resend** | Simple transactional email API from the Worker for Monday / Friday nudges. |
| **Cloudflare Pages** | Static SPA hosting with env-based config — pairs cleanly with the Worker URL for `VITE_HONO_API_BASE_URL`. |

---

## Monorepo layout

| Path | Role |
| --- | --- |
| **Repository root** | Vite + React SPA → deploy to **Cloudflare Pages**. |
| **`compass-backend/`** | Hono Worker → **Wrangler deploy**; cron + Resend + admin routes. |

More detail: [`compass-backend/README.md`](compass-backend/README.md).

---

## Local setup

Requires **Node 20+** and npm.

### 1. Clone and frontend

```bash
git clone https://github.com/ivangrhr/compass.git
cd compass
npm install
cp .env.example .env.local
```

Edit **`.env.local`**:

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Project URL from Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Yes | **Anon** public key (never the service role). |
| `VITE_HONO_API_BASE_URL` | For Worker features | e.g. `http://localhost:8787` when the backend is running. |

```bash
npm run dev
```

Open **http://localhost:5173**.

### 2. Backend (optional for cron / email / admin tests)

```bash
cd compass-backend
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars — real file on disk; see below (never commit .dev.vars)
npm run dev
```

Worker dev URL: **http://localhost:8787**

**`compass-backend/.dev.vars`** (gitignored), one `KEY=value` per line:

```bash
SUPABASE_URL=<same as VITE_SUPABASE_URL>
SUPABASE_SERVICE_ROLE_KEY=<Dashboard → Settings → API → service_role>
RESEND_API_KEY=<Resend API key>
# Optional — CORS for Pages / prod (localhost always allowed):
# ALLOWED_ORIGINS=https://your-app.pages.dev
# Or wildcard for any *.pages.dev host:
# ALLOWED_ORIGINS=https://*.pages.dev
```

### 3. Verify

```bash
# From compass-backend/
curl -s http://localhost:8787/health
```

---

## Scripts

**Frontend (root)**

```bash
npm run dev      # Vite
npm run build    # tsc + vite build
npm run preview  # production build locally
npm run lint
```

**Backend**

```bash
cd compass-backend
npm run dev        # wrangler dev :8787
npm run deploy     # wrangler deploy
npm run typecheck
```

---

## Production deploy (Day 12)

### 1. Push to GitHub

Ensure **`.env.local`**, **`compass-backend/.dev.vars`**, and **`compass-backend/.env`** are never committed (see root `.gitignore` and `compass-backend/.gitignore`).

```bash
git remote add origin https://github.com/ivangrhr/compass.git   # if not already added
git push -u origin main    # or master — match your default branch
```

### 2. Worker (deploy first)

```bash
cd compass-backend
npx wrangler login
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put ALLOWED_ORIGINS   # e.g. https://*.pages.dev until you have a fixed Pages URL
npm run deploy
```

Set **`COMPASS_APP_URL`** in the Worker dashboard to your real app URL when email links should point at production.

### 3. Cloudflare Pages (frontend)

| Setting | Value |
| --- | --- |
| Framework preset | **Vite** |
| Build command | `npm run build` |
| Output directory | **`dist`** |
| Root directory | **`/`** (if this repo is only Compass) |
| Node | Set **`NODE_VERSION=20`** (or newer) in env if needed |

**Pages environment variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_HONO_API_BASE_URL` (Worker URL, no trailing slash).

### 4. Supabase Auth URLs

**Authentication → URL configuration:** set **Site URL** and **Redirect URLs** to your production Pages host. See [Supabase redirect URL docs](https://supabase.com/docs/guides/auth/redirect-urls).

### 5. Tighten CORS

Replace wildcard **`https://*.pages.dev`** with your real origin(s) in **`ALLOWED_ORIGINS`**, then redeploy the Worker.

---

## API smoke tests

```bash
curl -s http://localhost:8787/health
curl -sI -H "Origin: http://localhost:5173" http://localhost:8787/health | grep -i access-control
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/test/auth-context   # expect 401 without JWT
```

Authenticated **test reminder** (production or local), after sign-in (use access token from session):

```bash
curl -sS -X POST "$WORKER_URL/admin/test-reminder/submit" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json"
```

---

## Design direction

Compass targets **trust and clarity**: restrained neutrals, indigo accent (`#4F46E5`), Inter/system typography, boardroom-style stats (not playful consumer UI). Light mode first; dark mode is a future enhancement.

---

## Roadmap (14-day build context)

- **Days 1–8** — Scaffold, Supabase auth, onboarding, weekly submission & check-in, history, manager & CEO dashboards, UI polish.  
- **Day 9** — Hono Worker scaffold, health + JWT probe, frontend `fetchHono`.  
- **Days 10–11** — Resend reminders, cron, `reminder_log`, admin test routes, mobile pass.  
- **Days 12–14** — Production deploy, documentation, demo prep.

---

## License

Specify a license when you open-source beyond portfolio display (e.g. MIT). Until then, all rights reserved unless you add a `LICENSE` file.
