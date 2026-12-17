-- One-time cleanup before the demo (2026-12-17).
-- Keeps only the 3 demo accounts and removes the "test cafe" (Hongdae) place.
-- Run once in the Supabase SQL Editor. Data only, no schema change.
--
-- Deleting from auth.users cascades to profiles, and from there to posts,
-- likes, comments, follows, collections, saved_places and visit_events.
-- Places these users added stay (created_by becomes NULL).
-- Their uploaded photo files stay in Storage but are no longer referenced.

begin;

-- 1. Delete every account except the demo accounts.
delete from auth.users
where id in (
  select id from public.profiles
  where username not in ('minji_eats', 'jun_bites', 'sora_foodie')
);

-- 2. Delete the test place (its posts were already removed by step 1).
delete from public.restaurants
where name = 'test cafe' and is_user_added;

-- 3. Check: should list only the 3 demo accounts.
select username from public.profiles order by username;

commit;
