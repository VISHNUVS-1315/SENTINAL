-- Sentinel: authenticated, auditable public-source intelligence workspace.
create extension if not exists pgcrypto;

create table if not exists public.signals (
  id text primary key,
  title text not null,
  summary text not null,
  source_name text not null,
  source_url text not null,
  category text not null default 'Vulnerability',
  severity text not null check (severity in ('Critical', 'High', 'Medium', 'Low')),
  vendor text,
  product text,
  published_at timestamptz not null,
  due_date date,
  ransomware_use text,
  metadata jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now()
);
create index if not exists signals_published_at_idx on public.signals (published_at desc);
create index if not exists signals_severity_idx on public.signals (severity, published_at desc);

create table if not exists public.feed_runs (
  source_name text primary key,
  last_success_at timestamptz,
  records_processed integer not null default 0,
  error_message text
);

create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  signal_id text references public.signals(id) on delete set null,
  title text not null check (length(trim(title)) between 3 and 160),
  summary text not null check (length(trim(summary)) between 10 and 5000),
  severity text not null check (severity in ('Critical', 'High', 'Medium', 'Low')),
  status text not null default 'Open' check (status in ('Open', 'Investigating', 'Resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cases_owner_created_idx on public.cases (owner_id, created_at desc);

create table if not exists public.case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists case_events_case_created_idx on public.case_events (case_id, created_at desc);

create or replace function public.set_case_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;
drop trigger if exists cases_set_updated_at on public.cases;
create trigger cases_set_updated_at before update on public.cases
for each row execute function public.set_case_updated_at();

create or replace function public.audit_case_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.case_events(case_id, actor_id, action, details)
    values (new.id, new.owner_id, 'created', jsonb_build_object('status', new.status));
  elsif old.status is distinct from new.status then
    insert into public.case_events(case_id, actor_id, action, details)
    values (new.id, new.owner_id, 'status_changed', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end; $$;
drop trigger if exists cases_audit on public.cases;
create trigger cases_audit after insert or update on public.cases
for each row execute function public.audit_case_change();

alter table public.signals enable row level security;
alter table public.feed_runs enable row level security;
alter table public.cases enable row level security;
alter table public.case_events enable row level security;

create policy "Authenticated users can read signals" on public.signals
for select to authenticated using (true);
create policy "Authenticated users can read feed status" on public.feed_runs
for select to authenticated using (true);
create policy "Owners can read cases" on public.cases
for select to authenticated using (owner_id = (select auth.uid()));
create policy "Owners can create cases" on public.cases
for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owners can update cases" on public.cases
for update to authenticated using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
create policy "Owners can read case events" on public.case_events
for select to authenticated using (
  exists (select 1 from public.cases where cases.id = case_events.case_id and cases.owner_id = (select auth.uid()))
);

grant select on public.signals, public.feed_runs to authenticated;
grant select, insert, update on public.cases to authenticated;
grant select on public.case_events to authenticated;
