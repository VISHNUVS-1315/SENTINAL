# Sentinel — Tamil Nadu Website Checker

A public website checker focused on Tamil Nadu domains. Enter a URL or domain to see the registered domain, RDAP creation and expiration dates, registrar, current DNS A records, and linked evidence. The result deliberately distinguishes an official `tn.gov.in` domain pattern from an unverified private website. It does not certify safety or ownership.

## Live site

https://sentinel-cyber-intelligence.onrender.com/

The Render static site builds the Vite app with:

```text
VITE_SUPABASE_URL=<Supabase project URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
```

The checker calls the `check-website` Supabase Edge Function. That function accepts a bounded public domain, queries RDAP through `rdap.org` and public DNS through Google DNS, and returns evidence links. It does not fetch arbitrary website content. The checker works without sign-in. If an analyst is already signed in, results are saved to `website_checks` and visible only to that user through row-level security.

## Local development

Copy `.env.example` to `.env.local`, set the Supabase URL and publishable key, then run `npm install` and `npm run dev`. On Windows, `OPEN_DASHBOARD.cmd` starts the local server.

## Supabase

Apply migrations under `supabase/migrations` in order. Deploy `supabase/functions/check-website/index.ts` as `check-website` with JWT verification disabled so visitors can use the public checker. The function performs read-only lookups and does not expose server secrets. The earlier CISA feed functions and case tables remain in the project, but the active interface is now focused on Tamil Nadu website checks. The previous dashboard implementation is retained in `src/legacy-dashboard.js`.

## Interpretation

- `tn.gov.in` and its subdomains match the Tamil Nadu government domain hierarchy. This is a domain-pattern check, not a content or malware scan.
- RDAP dates describe the registered domain, not the creation date of a particular page or subdomain.
- Other domains may be operated in Tamil Nadu, but location and ownership cannot be inferred from registration age or DNS alone.
- No TLS certificate, malware, phishing, or business-registration verification is currently performed.
