-- 006_api_grants.sql
-- New Supabase projects do NOT grant table access to the API roles by default.
-- Grant only what signed-in users need; RLS policies (003) still decide which
-- rows they can see or change. Visitors (anon) get no table access at all.
-- Column-level INSERT/UPDATE grants are already in 003_rls.sql.

grant usage on schema public to authenticated;

grant select on public.profiles to authenticated;

grant select, delete on
  public.follows,
  public.restaurants,
  public.posts,
  public.collections,
  public.saved_places,
  public.visit_events,
  public.likes,
  public.comments
to authenticated;
