create table public.directory_sites (
  hostname text primary key,
  site_name text not null,
  source_url text not null,
  registration_date timestamptz,
  domain_age_days integer,
  registrar text,
  dns_resolves boolean,
  checked_at timestamptz not null default now(),
  lookup_error text
);
create index directory_sites_registration_idx on public.directory_sites (registration_date desc nulls last);
alter table public.directory_sites enable row level security;
create policy "Public can read sourced directory sites" on public.directory_sites for select to anon, authenticated using (true);
grant select on public.directory_sites to anon, authenticated;

create table public.directory_scan_runs (
  id integer primary key default 1 check (id = 1),
  last_success_at timestamptz,
  discovered_count integer not null default 0,
  scanned_count integer not null default 0,
  error_message text
);
alter table public.directory_scan_runs enable row level security;
create policy "Public can read directory scan status" on public.directory_scan_runs for select to anon, authenticated using (true);
grant select on public.directory_scan_runs to anon, authenticated;
