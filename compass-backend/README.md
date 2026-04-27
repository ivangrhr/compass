# Compass backend (Cloudflare Workers)

Hono app for **cron jobs** (e.g. email reminders) and other **server-only** logic. The Vite frontend still talks to Supabase directly for product reads/writes.

See the **root** [`README.md`](../README.md) for full monorepo setup, secrets, and deploy notes.

### Wrangler must run in this folder

Run **`npm run dev`**, **`wrangler deploy`**, and **`wrangler secret put`** from **`compass-backend/`** (where `wrangler.toml` lives). From the repo root, use:

`npx wrangler <command> --cwd compass-backend`

### `.dev.vars` is a file, not shell exports

After `cp .dev.vars.example .dev.vars`, **open `.dev.vars` in an editor** and paste `KEY=value` lines. Typing `SUPABASE_URL=...` at the shell prompt does not write the file.

```bash
npm install
cp .dev.vars.example .dev.vars   # then edit the file (never commit .dev.vars)
npm run dev                       # http://localhost:8787
```
