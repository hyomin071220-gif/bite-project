-- 002_triggers.sql
-- Database triggers: signup, updated_at, first visit on publish,
-- and moving places to "Unsorted" when a custom collection is deleted.

-- ---------------------------------------------------------------
-- On auth.users insert: create the profile row and the "Unsorted" collection.
-- Username comes from sign-up metadata ({ username }); if missing
-- (e.g. user created in the dashboard), a placeholder is generated.
-- ---------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(
      nullif(lower(trim(new.raw_user_meta_data ->> 'username')), ''),
      'user_' || substr(replace(new.id::text, '-', ''), 1, 8)
    )
  );

  insert into public.collections (owner_id, name, visibility, is_system)
  values (new.id, 'Unsorted', 'private', true);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Keep created_at fixed and bump updated_at on edit (posts, comments)
-- ---------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- Publishing a post records one visit if the user has none for that place.
-- Runs as the post author (security invoker), so RLS still applies.
-- ---------------------------------------------------------------
create or replace function public.record_first_visit_on_post()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.visit_events (user_id, restaurant_id)
  select new.user_id, new.restaurant_id
  where not exists (
    select 1 from public.visit_events v
    where v.user_id = new.user_id and v.restaurant_id = new.restaurant_id
  );
  return new;
end;
$$;

create trigger posts_record_first_visit
  after insert on public.posts
  for each row execute function public.record_first_visit_on_post();

-- ---------------------------------------------------------------
-- Deleting a custom collection moves its places to "Unsorted".
-- (Deleting "Unsorted" itself is blocked by RLS in 003.)
-- ---------------------------------------------------------------
create or replace function public.move_places_to_unsorted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  unsorted_id uuid;
begin
  if old.is_system then
    return old;
  end if;

  select c.id into unsorted_id
  from public.collections c
  where c.owner_id = old.owner_id and c.is_system;

  -- No "Unsorted" (e.g. whole account being removed): let cascade delete.
  if unsorted_id is null then
    return old;
  end if;

  -- Drop rows already present in "Unsorted" to respect the unique constraint.
  delete from public.saved_places s
  where s.collection_id = old.id
    and exists (
      select 1 from public.saved_places u
      where u.collection_id = unsorted_id
        and u.user_id = s.user_id
        and u.restaurant_id = s.restaurant_id
    );

  update public.saved_places
  set collection_id = unsorted_id
  where collection_id = old.id;

  return old;
end;
$$;

create trigger collections_move_places_before_delete
  before delete on public.collections
  for each row execute function public.move_places_to_unsorted();
