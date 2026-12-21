alter function public.set_case_updated_at() set search_path = public;
revoke execute on function public.audit_case_change() from public, anon, authenticated;
revoke execute on function public.set_case_updated_at() from public, anon, authenticated;
