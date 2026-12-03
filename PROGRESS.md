# BITE – Progress Check

Student: Hyomin Lee · Course: Data & AI · Date: 2026-12-03 · Final deadline: 2026-12-17

BITE is a photo-first social food discovery web app (Discover -> Save -> Visit -> Share).
Full spec: `docs/proposal.md`. Development rules: `CLAUDE.md`.

## Tech stack (all free)
React + Vite + TypeScript + Tailwind CSS + Lucide icons · Supabase (Auth, PostgreSQL, private Storage, Row Level Security) · Leaflet + OpenStreetMap · Vercel Hobby

## Status summary
- **P0 (must have): 6 / 6 done**
- **P1 (should have): 6 / 6 done**
- **P2 (if time is left): not started**

## Done

### P0
| # | Feature | Notes |
|---|---------|-------|
| 1 | Auth | Email + password, unique username, bio editing, logout. Profile row + "Unsorted" collection created by a DB trigger. |
| 2 | Restaurants + search | 30 Seoul places seeded from OpenStreetMap coordinates. Loaded once, filtered in the browser by name / branch / local name / neighborhood. |
| 3 | Create post | Camera-first two-step flow, in-browser compression (JPEG/PNG/WebP), place picker, caption, rating 1-5, audience (public / followers), progress + error + retry. Orphan image is deleted if the post row fails. Portrait / landscape photo shapes. |
| 4 | Feed | Followed users + own posts, newest first, keyset pagination (10 per page on `created_at, id`). Restaurant name + branch under the photo. |
| 5 | Bookmark | One tap saves to "Unsorted". |
| 6 | Map | OSM color tiles, Want to Visit vs Visited markers, place panel, "Mark as visited" (one tap = one event, double-tap guard), undo last visit, custom marker colors. |

### P1
| # | Feature | Notes |
|---|---------|-------|
| 7 | Follow | Follow / unfollow, follower and following lists. |
| 8 | Likes + comments | Like toggle with count and likers list; comments add / edit own / delete own. |
| 9 | Collections | Custom collections, save sheet to choose a collection, move / remove saved places. |
| 10 | Profile | Avatar, bio, counts, Posts grid tab, Places tab, post detail page, Memories calendar. |
| 11 | Own posts | Edit caption / rating, delete (also deletes the image file), archive (hide from others without deleting). |
| 12 | Search | People search by username; tabs All / Places / People. |

## Security / privacy design
- RLS enabled on every public table with per-operation policies (`supabase/migrations/003_rls.sql`).
- One visibility helper `can_view_post(post_id)` (SECURITY DEFINER, fixed `search_path`) used by posts, likes, comments and storage policies.
- Post photos in a **private** bucket; DB stores only the storage path; photos shown with short-lived signed URLs. Only avatars are public.
- Only the public anon key is used in the client, via env vars. `.env.local` is excluded from Git and from this zip.

## Database migrations (`supabase/migrations/`)
1. `001_tables.sql` – tables, unique constraints, checks
2. `002_triggers.sql` – profile + "Unsorted" on sign-up, `updated_at`, first visit on publish, move places to "Unsorted" when a collection is deleted
3. `003_rls.sql` – RLS policies and `can_view_post`
4. `004_storage.sql` – private post-photo bucket, public avatar bucket, storage policies
5. `005_username_check.sql` – username availability check before sign-up
6. `006_api_grants.sql` – table grants for signed-in users (anon gets none)
7. `007_post_archive.sql` – post archive (`archived_at`)

Seed: `supabase/seed/restaurants.sql`

## Remaining work (until 2026-12-17)
1. Run the full 3-account security checklist (A author / B follower / C non-follower) against the API, not only the UI.
2. Demo data: 3 demo accounts with mutual follows and ~15 posts.
3. Production deploy on Vercel and final build check.
4. P2 if time allows: add a missing place by dropping a pin (with ~100 m duplicate guard), then dark mode.

## How to run
```
npm install
# create .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```
Apply the SQL files in `supabase/migrations/` in order, then `supabase/seed/restaurants.sql`, in the Supabase SQL editor.
