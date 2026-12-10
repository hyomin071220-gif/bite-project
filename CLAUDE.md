# BITE – See it. Save it. Eat it.

Photo-first social food discovery web app. Core loop: Discover -> Save -> Visit -> Share.
Solo university project (Data & AI course). Deadline: 2026-12-17. Everything must be free.

Full spec: `docs/proposal.md`. Before building a feature, read the matching section of that file.
If this file and the proposal disagree, ask the developer instead of guessing.

## Working with the developer
- The developer is a university student building this with vibe coding. Reply in Korean; keep code, comments, commit messages and UI text in English.
- Work on ONE feature at a time. Do not build several features in one go.
- Before coding a feature: say in 2-3 lines what you will change and which files.
- After coding a feature: tell the developer (1) how to run it, (2) exactly what to click to test it, (3) what should happen.
- Keep explanations short and plain. Explain any new concept once, briefly.
- Never delete or rewrite working code unless asked. Prefer small, reviewable changes.
- Suggest a `git commit` message after each working feature.

## Tech stack (free only)
- Frontend: React + Vite + Tailwind CSS + Lucide React icons
- Backend: Supabase free plan (Auth, PostgreSQL, Storage, Row Level Security). No separate server.
- Map: Leaflet + OpenStreetMap tiles (original colors, no grayscale filter)
- Hosting: Vercel Hobby
- No paid APIs, no paid plans, no external restaurant/geocoding/music APIs.
- Do not add a new dependency without telling the developer why.

## Hard rules (never break)
1. Never use or mention the `service_role` key in frontend code or Git. Only the public anon/publishable key goes in the client, via env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). `.env*` files are in `.gitignore`.
2. RLS is enabled on every table in the public schema. Write policies per table and per operation.
3. Post photos live in a PRIVATE bucket. Store the storage path in the DB (never a public URL). Show photos via short-lived signed URLs. Only avatars may use a public bucket.
4. Use one helper `can_view_post(post_id)` (SECURITY DEFINER, fixed search_path) in the policies for posts, likes, comments, and storage. Use `(select auth.uid())` inside policies.
5. Any DB view must use `security_invoker = on`, or avoid views.
6. Restaurant representative photos and collection covers come only from posts the current viewer can see.
7. All UI text lives in `src/constants/strings.ts`. No hard-coded UI strings in components.
8. Do not build anything listed under "Out of scope".
9. Do not copy restaurant data from other map services. Coordinates come from OpenStreetMap only.

## Database (Supabase PostgreSQL)
Tables: profiles, follows, restaurants, posts, collections, saved_places, visit_events, likes, comments.
- Put all schema changes in `supabase/migrations/` as numbered `.sql` files. Never change the DB by hand without also saving the SQL there.
- Trigger on `auth.users` insert: create the profile row and the system collection "Unsorted".
- Unique constraints: follows (follower_id, following_id), likes (post_id, user_id), saved_places (user_id, restaurant_id, collection_id), collections (owner_id, name), profiles.username.
- Checks: follower_id <> following_id; rating 1-5; latitude/longitude ranges; text length limits.
- `posts.audience`: `public` | `followers` (`close_friends` is reserved, not used).
- `collections.visibility`: `private` (default) | `followers`. "Unsorted" is system and cannot be deleted. Deleting a custom collection moves its places to "Unsorted".
- `saved_places.source_post_id`: ON DELETE SET NULL.
- Visit count = COUNT of `visit_events` rows. "Visited" = at least 1 event. Undo deletes the latest event.
- Publishing a post records one visit for that place if the user has none yet.
- `created_at` of a post never changes on edit; `updated_at` does.
- Feed pagination: 10 posts at a time, keyset on (created_at, id). No algorithmic ranking.

## Features and priority
Build in this order. Do not start a lower priority until the one above works.

**P0 (must have)**
1. Auth (email + password), unique username, bio, profile row via trigger
2. Seed restaurants (~30 places in Seoul) + search by name / branch / local name / neighborhood (load once, filter in browser)
3. Create post: pick photo -> compress in browser (JPEG/PNG/WebP) -> choose place -> optional caption + rating 1-5 -> audience -> publish. Show progress, error, retry.
4. Feed: followed users + own posts, newest first, large photo, restaurant name + branch directly under the photo, like/comment/bookmark buttons
5. Bookmark to "Unsorted" in one tap
6. Map: Leaflet, color tiles, colored markers, Want to Visit vs Visited, place panel, "Mark as visited" (one tap = one event, brief disable to prevent double tap), undo last visit

**P1 (should have)**
7. Follow / unfollow, follower and following lists
8. Likes (toggle) and comments (add, edit own, delete own)
9. Custom collections, move saved place, remove saved place
10. Profile: photo, bio, counts, Posts grid tab, Places tab
11. Delete own post (also delete image file), edit caption/rating
12. People search by username, search tabs (All / Places / People)

**P2 (only if time is left)**
13. Add a missing place by dropping a pin (with duplicate guard within ~100 m)
14. Zoom-based photo thumbnails on map markers
15. Dark mode
16. Collection visibility = followers

## Out of scope (do NOT build)
Close Friends, private accounts / follow approval, blocking, notifications, friend tagging / Tagged tab, music info, post search, creator accounts, external restaurant/location APIs, push notifications, recommendations, full account deletion.

## UI rules
- Mobile-first. Bottom nav on mobile (Feed, Map, Post, Profile). Desktop: centered content column.
- Monochrome interface; food photos keep their colors. The map is the only color exception (original-color tiles, colored markers).
- Light: bg #FFFFFF, text/icons #111111, secondary #8E8E93, border #EAEAE6, inactive tab icons #A1A1AA.
- Fonts: Plus Jakarta Sans (Latin + numbers) with Pretendard (Korean), loaded from free CDNs. Icons use strokeWidth 2.2+.
- Dark: bg #0D0D0D, text #F5F5F5, secondary #8E8E93, border #2C2C2E, inactive tab icons #636366, soft fill #1A1A1A. Toggle on Profile, saved in localStorage (`bite-theme`), class `dark` on <html>.
- Every async action needs loading, empty, and error states. Empty feed shows a "find people to follow" prompt.
- OSM tiles: standard HTTPS URL with attribution, never bulk download, do not strip Referer.

## Suggested folder structure
```
docs/proposal.md
supabase/migrations/
supabase/seed/restaurants.sql
src/
  components/
  pages/            # Feed, Map, Post, Profile, Search
  lib/              # supabaseClient.ts, image compression, helpers
  constants/strings.ts
  hooks/
```

## Edge cases to remember
- Upload fails -> no post row. Post row fails after upload -> delete the orphan image. User can retry.
- Reject unsupported file types / oversized files before upload.
- Duplicate follow / like / save is blocked by unique constraints; treat repeated taps as idempotent.
- A place with posts cannot be edited or deleted by its creator.
- Unfollow: followers-only posts disappear from the feed; signed URLs are short-lived.
- Free Supabase projects pause when inactive: show a clear error state if the backend is unreachable.

## Testing checklist (do not skip)
Use 3 accounts: A (author), B (follows A), C (does not follow A). Test against the database/API directly, not only the UI.
1. C cannot see A's followers-only post (feed, profile, place panel, direct request).
2. C cannot open that post's image (no signed URL; direct path fails).
3. C cannot see likes/comments on it.
4. B can see it; after B unfollows, B cannot.
5. A's private collections are invisible to B and C.
6. B cannot edit/delete A's posts, comments, or collections.
7. No double like, no double follow.
8. `service_role` key is not present in the built frontend files.

## Commands
```
npm install
npm run dev        # local dev server
npm run build      # production build (check for errors before deploying)
```

## Demo data
3 demo accounts with mutual follows and ~15 posts using own photos or free-licensed images, so the feed is not empty on demo day.
