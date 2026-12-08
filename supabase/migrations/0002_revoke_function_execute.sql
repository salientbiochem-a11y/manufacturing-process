revoke execute on function public.write_audit() from public, anon, authenticated;
revoke execute on function public.guard_sensitive_changes() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.current_role_name() from public, anon;
revoke execute on function public.has_perm(text, text) from public, anon;
grant execute on function public.has_perm(text, text) to authenticated;
grant execute on function public.current_role_name() to authenticated;
