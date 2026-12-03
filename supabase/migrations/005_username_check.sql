-- 005_username_check.sql
-- Lets the sign-up form check if a username is free BEFORE the account exists.
-- Visitors (anon) cannot read profiles, so this SECURITY DEFINER function
-- returns only true/false and nothing else.

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles p
    where p.username = lower(trim(p_username))
  );
$$;

revoke execute on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;
