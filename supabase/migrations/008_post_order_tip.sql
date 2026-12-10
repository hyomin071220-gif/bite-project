-- 008_post_order_tip.sql
-- Optional "order tip / recommended menu" on a post.
-- null = no tip (an empty input is saved as null, never as '').
-- Visibility follows the post row itself (posts RLS / can_view_post), so no new policy is needed.

alter table public.posts
  add column order_tip text
  check (order_tip is null or char_length(order_tip) between 1 and 300);

-- Authors may set it when publishing (column-level grant, like the other post columns).
grant insert (order_tip) on public.posts to authenticated;
