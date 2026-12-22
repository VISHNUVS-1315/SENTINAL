# Sentinel — Tamil Nadu Website Checker

## PS1 — Agentic AI for Cybercrime Investigation

The **PS1 Investigation** workspace accepts an incident title, narrative, date, loss amount, website, contact information, transaction reference, and an optional police case number. It extracts URLs, email addresses, phone numbers, and possible UPI IDs from the narrative, and checks a supplied website domain against public RDAP and DNS sources. Private incident records are stored in `fraud_incidents` with owner-only row-level security. Analysts can update status and export a case report.

The current extraction is deterministic. No AI model, police complaint database, phone subscriber database, bank data, or private case registry is connected. A user-entered police case number is marked unverified. Only a domain name is sent to public lookup services; incident text and payment/contact details stay in the private Supabase record.

An English-language public intelligence dashboard for Tamil Nadu website monitoring. Auto Search discovers sites from the official NIC Tamil Nadu website directory and checks their public RDAP registration dates and DNS records. The source directory is refreshed at most once every six hours. A separate manual checker accepts a URL or domain. Enter a URL or domain to see the registered domain, RDAP creation and expiration dates, registrar, current DNS A records, and linked evidence. The result deliberately distinguishes an official `tn.gov.in` domain pattern from an unverified private website. It does not certify safety or ownership.

## Live site

https://sentinel-cyber-intelligence.onrender.com/

The Render static site builds the Vite app with:

```text
VITE_SUPABASE_URL=<Supabase project URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
```

The dashboard calls the `auto-scan-tn` Supabase Edge Function and stores discovered sites in `directory_sites` with public read-only RLS. The checker calls the `check-website` Supabase Edge Function. That function accepts a bounded public domain, queries RDAP through `rdap.org` and public DNS through Google DNS, and returns evidence links. It does not fetch arbitrary website content. The checker works without sign-in. If an analyst is already signed in, results are saved to `website_checks` and visible only to that user through row-level security.

## Local development

Copy `.env.example` to `.env.local`, set the Supabase URL and publishable key, then run `npm install` and `npm run dev`. On Windows, `OPEN_DASHBOARD.cmd` starts the local server.

## Supabase

Apply migrations under `supabase/migrations` in order. Deploy `supabase/functions/check-website/index.ts` as `check-website` and `supabase/functions/auto-scan-tn/index.ts` as `auto-scan-tn`, both with JWT verification disabled so visitors can use the public checker. The function performs read-only lookups and does not expose server secrets. The earlier CISA feed functions and case tables remain in the project, but the active interface is now focused on Tamil Nadu website checks. The previous dashboard implementation is retained in `src/legacy-dashboard.js`.

## Interpretation

- `tn.gov.in` and its subdomains match the Tamil Nadu government domain hierarchy. This is a domain-pattern check, not a content or malware scan.
- RDAP dates describe the registered domain, not the creation date of a particular page or subdomain.
- Other domains may be operated in Tamil Nadu, but location and ownership cannot be inferred from registration age or DNS alone.
- No TLS certificate, malware, phishing, or business-registration verification is currently performed.

## Coverage and limits

Auto Search covers websites currently listed in the NIC Tamil Nadu directory, not every website in Tamil Nadu. A missing DNS record or young registered domain is a review lead, not a fraud finding. Complaint counts and police case references require an authorized complaint/case data source; none has been connected. The dashboard does not invent these records or claim police database access. The background particle field responds to cursor movement and respects reduced-motion settings.
