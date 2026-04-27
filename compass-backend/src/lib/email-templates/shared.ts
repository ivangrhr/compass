export interface EmailProfile {
  full_name: string
  email: string
}

export function emailShell(args: {
  title: string
  preheader: string
  bodyHtml: string
  ctaLabel: string
  ctaUrl: string
}): string {
  const { title, preheader, bodyHtml, ctaLabel, ctaUrl } = args
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin:0; padding:0; background:#f8fafc; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; color:#0f172a; }
    .wrap { max-width: 560px; margin: 0 auto; padding: 32px 20px; }
    .card { background:#ffffff; border-radius:12px; padding:28px 24px; border:1px solid #e2e8f0; }
    .preheader { display:none; max-height:0; overflow:hidden; }
    h1 { font-size:20px; line-height:1.35; margin:0 0 12px; color:#1e1b4b; }
    p { font-size:15px; line-height:1.6; margin:0 0 14px; color:#334155; }
    .cta { display:inline-block; margin-top:8px; padding:12px 20px; border-radius:8px; background:#4f46e5; color:#ffffff !important; text-decoration:none; font-weight:600; font-size:14px; }
    .muted { font-size:12px; color:#64748b; margin-top:20px; }
  </style>
</head>
<body>
  <span class="preheader">${escapeHtml(preheader)}</span>
  <div class="wrap">
    <div class="card">
      <h1>${escapeHtml(title)}</h1>
      ${bodyHtml}
      <p style="margin-top:20px"><a class="cta" href="${escapeAttr(ctaUrl)}">${escapeHtml(ctaLabel)}</a></p>
      <p class="muted">Compass — weekly priorities, clearly tracked.</p>
    </div>
  </div>
</body>
</html>`
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replaceAll("'", "&#39;")
}

export function firstName(fullName: string): string {
  const t = fullName.trim()
  if (!t) return "there"
  return t.split(/\s+/)[0] ?? "there"
}
