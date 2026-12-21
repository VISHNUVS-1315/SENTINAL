revoke all on public.signals, public.feed_runs, public.cases, public.case_events from anon, authenticated;

grant select on public.signals, public.feed_runs to authenticated;
grant select, insert, update on public.cases to authenticated;
grant select on public.case_events to authenticated;
