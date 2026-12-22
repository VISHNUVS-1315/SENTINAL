create table public.website_checks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  hostname text not null,
  checked_at timestamptz not null default now(),
  assessment text not null,
  result jsonb not null
);
create index website_checks_owner_checked_idx on public.website_checks (owner_id, checked_at desc);
alter table public.website_checks enable row level security;
create policy "Owners can read website checks" on public.website_checks for select to authenticated using (owner_id = (select auth.uid()));
create policy "Owners can save website checks" on public.website_checks for insert to authenticated with check (owner_id = (select auth.uid()));
grant select, insert on public.website_checks to authenticated;
