-- 003_rls.sql
-- Row Level Security: helper functions, policies per table and operation,
-- and column-level privileges (which columns a user may insert/update).
-- Only signed-in users ("authenticated") get any access; anon gets none.

-- ---------------------------------------------------------------
-- Enable RLS on every table
-- ---------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.follows      enable row level security;
alter table public.restaurants  enable row level security;
alter table public.posts        enable row level security;
alter table public.collections  enable row level security;
alter table public.saved_places enable row level security;
alter table public.visit_events enable row level security;
alter table public.likes        enable row level security;
alter table public.comments     enable row level security;

-- ---------------------------------------------------------------
-- Helper functions (SECURITY DEFINER + fixed search_path)
-- They read tables without RLS so policies don't recurse.
-- ---------------------------------------------------------------

-- True if the current user follows target_user_id (accepted).
create or replace function public.is_following(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.follows f
    where f.follower_id = (select auth.uid())
      and f.following_id = target_user_id
      and f.status = 'accepted'
  );
$$;

-- THE single rule for post visibility. Used by posts, likes, comments, storage.
-- Signed-in only. Author always; public posts for everyone signed in;
-- followers posts only for accepted followers.
create or replace function public.can_view_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post_id
      and (select auth.uid()) is not null
      and (
        p.user_id = (select auth.uid())
        or p.audience = 'public'
        or (p.audience = 'followers' and public.is_following(p.user_id))
      )
  );
$$;

-- True if any post (visible or not) uses this place.
create or replace function public.restaurant_has_posts(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p where p.restaurant_id = p_restaurant_id
  );
$$;

revoke execute on function public.is_following(uuid) from public, anon;
revoke execute on function public.can_view_post(uuid) from public, anon;
revoke execute on function public.restaurant_has_posts(uuid) from public, anon;
grant execute on function public.is_following(uuid) to authenticated;
grant execute on function public.can_view_post(uuid) to authenticated;
grant execute on function public.restaurant_has_posts(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Column-level privileges: clients may only write these columns.
-- (id, created_at, updated_at, is_system, status... are server-controlled.)
-- ---------------------------------------------------------------
revoke insert, update on public.profiles, public.follows, public.restaurants,
  public.posts, public.collections, public.saved_places, public.visit_events,
  public.likes, public.comments
  from anon, authenticated;

-- profiles: rows are created by the signup trigger only
grant update (username, bio, avatar_path) on public.profiles to authenticated;

grant insert (follower_id, following_id) on public.follows to authenticated;

grant insert (name, name_local, branch_name, address, neighborhood,
              latitude, longitude, cuisine, created_by, is_user_added)
  on public.restaurants to authenticated;
grant update (name, name_local, branch_name, address, neighborhood,
              latitude, longitude, cuisine)
  on public.restaurants to authenticated;

grant insert (user_id, restaurant_id, image_path, caption, rating, audience)
  on public.posts to authenticated;
grant update (caption, rating) on public.posts to authenticated;

grant insert (owner_id, name, visibility) on public.collections to authenticated;
grant update (name, visibility) on public.collections to authenticated;

grant insert (user_id, restaurant_id, collection_id, source_post_id)
  on public.saved_places to authenticated;
grant update (collection_id) on public.saved_places to authenticated;

grant insert (user_id, restaurant_id) on public.visit_events to authenticated;

grant insert (post_id, user_id) on public.likes to authenticated;

grant insert (post_id, user_id, content) on public.comments to authenticated;
grant update (content) on public.comments to authenticated;

-- ---------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------
create policy "profiles: signed-in users can read"
  on public.profiles for select to authenticated
  using (true);

create policy "profiles: users update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (avatar_path is null or avatar_path like (select auth.uid())::text || '/%')
  );

-- ---------------------------------------------------------------
-- follows (all accounts are open; lists are visible to signed-in users)
-- ---------------------------------------------------------------
create policy "follows: signed-in users can read"
  on public.follows for select to authenticated
  using (true);

create policy "follows: users follow as themselves"
  on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and status = 'accepted');

create policy "follows: users unfollow own"
  on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- restaurants (everyone signed in can read; creator edits only while unused)
-- ---------------------------------------------------------------
create policy "restaurants: signed-in users can read"
  on public.restaurants for select to authenticated
  using (true);

create policy "restaurants: users add places as themselves"
  on public.restaurants for insert to authenticated
  with check (created_by = (select auth.uid()) and is_user_added);

create policy "restaurants: creator updates place without posts"
  on public.restaurants for update to authenticated
  using (created_by = (select auth.uid()) and not public.restaurant_has_posts(id))
  with check (created_by = (select auth.uid()));

create policy "restaurants: creator deletes place without posts"
  on public.restaurants for delete to authenticated
  using (created_by = (select auth.uid()) and not public.restaurant_has_posts(id));

-- ---------------------------------------------------------------
-- posts
-- ---------------------------------------------------------------
-- The author check comes first so INSERT ... RETURNING works for the author
-- (can_view_post cannot see a row inserted by the same statement).
create policy "posts: visible per can_view_post"
  on public.posts for select to authenticated
  using (user_id = (select auth.uid()) or public.can_view_post(id));

create policy "posts: users create own, image in own folder"
  on public.posts for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and image_path like (select auth.uid())::text || '/%'
  );

create policy "posts: users update own"
  on public.posts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "posts: users delete own"
  on public.posts for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- likes (follow the visibility of their post)
-- ---------------------------------------------------------------
create policy "likes: visible if post is visible"
  on public.likes for select to authenticated
  using (public.can_view_post(post_id));

create policy "likes: users like visible posts as themselves"
  on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));

create policy "likes: users remove own"
  on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- comments (follow the visibility of their post)
-- ---------------------------------------------------------------
create policy "comments: visible if post is visible"
  on public.comments for select to authenticated
  using (public.can_view_post(post_id));

create policy "comments: users comment on visible posts as themselves"
  on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));

create policy "comments: users edit own"
  on public.comments for update to authenticated
  using (user_id = (select auth.uid()) and public.can_view_post(post_id))
  with check (user_id = (select auth.uid()));

create policy "comments: users delete own"
  on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- collections (private by default; 'followers' visible to followers)
-- ---------------------------------------------------------------
create policy "collections: owner, or followers if visibility = followers"
  on public.collections for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (visibility = 'followers' and public.is_following(owner_id))
  );

create policy "collections: users create own"
  on public.collections for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "collections: owner updates custom collections"
  on public.collections for update to authenticated
  using (owner_id = (select auth.uid()) and not is_system)
  with check (owner_id = (select auth.uid()));

create policy "collections: owner deletes custom collections"
  on public.collections for delete to authenticated
  using (owner_id = (select auth.uid()) and not is_system);

-- ---------------------------------------------------------------
-- saved_places (visible like their collection)
-- ---------------------------------------------------------------
create policy "saved_places: owner, or followers if collection is shared"
  on public.saved_places for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.collections c
      where c.id = collection_id
        and c.visibility = 'followers'
        and public.is_following(c.owner_id)
    )
  );

create policy "saved_places: users save into own collections"
  on public.saved_places for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = (select auth.uid())
    )
    and (source_post_id is null or public.can_view_post(source_post_id))
  );

create policy "saved_places: users move own between own collections"
  on public.saved_places for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = (select auth.uid())
    )
  );

create policy "saved_places: users remove own"
  on public.saved_places for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- visit_events (only the owner sees and changes their visits)
-- ---------------------------------------------------------------
create policy "visit_events: users read own"
  on public.visit_events for select to authenticated
  using (user_id = (select auth.uid()));

create policy "visit_events: users add own"
  on public.visit_events for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "visit_events: users delete own"
  on public.visit_events for delete to authenticated
  using (user_id = (select auth.uid()));
