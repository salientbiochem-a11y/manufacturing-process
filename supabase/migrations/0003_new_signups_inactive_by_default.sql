-- Self-registered accounts get no access until an admin activates them.
alter table public.profiles alter column is_active set default false;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, is_active)
  values (new.id, new.raw_user_meta_data->>'full_name', false);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
