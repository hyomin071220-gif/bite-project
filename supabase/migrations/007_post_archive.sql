-- 007_post_archive.sql
-- Archive: hide my own post from everyone else without deleting it.
-- archived_at is null = normal post; a timestamp = archived (only the author sees it).
-- Because can_view_post() is the single visibility rule, archived posts are also
-- hidden from others in likes, comments and storage (photo files).

alter table public.posts add column archived_at timestamptz;

-- Authors archive / unarchive their own posts (row access: "posts: users update own").
grant update (archived_at) on public.posts to authenticated;

-- Same rule as 003, plus: non-authors never see archived posts.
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
        or (
          p.archived_at is null
          and (
            p.audience = 'public'
            or (p.audience = 'followers' and public.is_following(p.user_id))
          )
        )
      )
  );
$$;
