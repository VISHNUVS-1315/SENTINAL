# Sentinel — Cyber Patrolling & Digital Intelligence

An authenticated intelligence dashboard backed by Supabase. It imports the latest entries from the official CISA Known Exploited Vulnerabilities catalog, stores investigations in PostgreSQL, and records case status changes.

## Hosted site

The Render static site builds this Vite application. Add these **build environment** variables in Render:

```text
VITE_SUPABASE_URL=<Supabase project URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
```

The publishable key is intended for browser use. Never place a Supabase service-role key in a `VITE_` variable.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local` and fill in your project URL and publishable key.
3. Run `npm install` and `npm run dev`.

On Windows, double-click `OPEN_DASHBOARD.cmd` after setting `.env.local`. Keep the server window open. Opening `index.html` directly with `file://` does not load Vite modules.

## Supabase setup

1. Apply `supabase/migrations/202612210001_initial.sql` to the project.
2. Deploy `supabase/functions/sync-kev/index.ts` as `sync-kev` with JWT verification enabled.
3. Configure Supabase Auth's Site URL and allowed redirect URL to the hosted site URL so email sign-in links return to the dashboard.

The Edge Function verifies the signed-in user, fetches the CISA JSON catalog, normalizes the newest 150 entries, and upserts them using its server-side service role. A successful refresh is throttled to once per hour. The browser key cannot write signals. Row-level security confines cases and case events to their owner.

## Current scope

- Real CISA KEV source records with timestamps, official source links, vendor and product fields
- Analyst sign-in via Supabase Auth email link
- Persistent cases, status updates, and audit events
- Search, filters, entity relationships, and JSON export
- Rule-based priority: ransomware association or a due date within 14 days is Critical; other catalog entries are High

The priority rule supports triage but is not an AI model or a vulnerability severity score. CISA KEV covers known exploited vulnerabilities; it does not constitute social-media monitoring, phishing detection, dark-web collection, or general cyber patrolling. Those need separately authorized source connectors and, for AI classification, a configured model provider.
