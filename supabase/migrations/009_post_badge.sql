-- 009_post_badge.sql
-- Optional "stamp" badge on a post: one of five fixed keys, or null (none).
-- Labels (emoji + text) live in the app (src/constants/strings.ts); the DB stores only the key.
-- Visibility follows the post row itself (posts RLS / can_view_post), so no new policy is needed.

alter table public.posts
  add column badge text
  check (badge is null or badge in ('must_go', 'first_visit', 'worth_it', 'vibe_check', 'skip'));

-- Authors may set it when publishing (column-level grant, like the other post columns).
grant insert (badge) on public.posts to authenticated;
