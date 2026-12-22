create table public.fraud_incidents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 160),
  description text not null check (length(trim(description)) between 20 and 10000),
  occurred_at date,
  loss_amount_inr numeric(14,2) check (loss_amount_inr >= 0),
  website_domain text,
  contact_details text,
  payment_reference text,
  police_case_number text,
  indicators jsonb not null default '{}'::jsonb,
  domain_report jsonb,
  status text not null default 'Open' check (status in ('Open','Investigating','Escalated','Closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index fraud_incidents_owner_created_idx on public.fraud_incidents (owner_id, created_at desc);
create trigger fraud_incidents_set_updated_at before update on public.fraud_incidents
for each row execute function public.set_case_updated_at();
alter table public.fraud_incidents enable row level security;
create policy "Owners can read fraud incidents" on public.fraud_incidents for select to authenticated using (owner_id = (select auth.uid()));
create policy "Owners can create fraud incidents" on public.fraud_incidents for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owners can update fraud incidents" on public.fraud_incidents for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select, insert, update on public.fraud_incidents to authenticated;
