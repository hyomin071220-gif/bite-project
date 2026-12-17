# BITE – Progress Check

Student: Hyomin Lee · Course: Data & AI · Last updated: 2026-12-17 · Final deadline: 2026-12-17

BITE is a photo-first social food discovery web app (Discover -> Save -> Visit -> Share).
Full spec: `docs/proposal.md`. Development rules: `CLAUDE.md`.

**Live app:** https://bite-project.vercel.app (Vercel Hobby, auto-deploys on every push to `main`)

## Tech stack (all free)
React + Vite + TypeScript + Tailwind CSS + Lucide icons · Supabase (Auth, PostgreSQL, private Storage, Row Level Security) · Leaflet + OpenStreetMap · Vercel Hobby

## Status summary
- **P0 (must have): 6 / 6 done**
- **P1 (should have): 6 / 6 done**
- **P2 (if time is left): 2 / 4 done** (add place by pin, dark mode)
- **Security checklist: 30 / 30 checks passed** (run against the API, 2026-12-17)
- **Demo data: seeded** (3 demo accounts, 24 posts from own photos, spread over 2026-11-01 to 12-16)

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

### P2
| # | Feature | Status |
|---|---------|--------|
| 13 | Add a missing place by dropping a pin | Done. Pin + name + optional branch / cuisine, warning if a place exists within ~100 m. |
| 14 | Zoom-based photo thumbnails on map markers | Not built. |
| 15 | Dark mode | Done. Toggle on Profile, saved in localStorage (`bite-theme`), `dark` class on `<html>`. |
| 16 | Collection visibility = followers | Not built (collections stay private). |

### Extras (small additions on top of the post feature)
- **Order tip:** optional "what to order" note on a post, shown as a receipt-style toggle in the feed (migration 008).
- **Stamp badge:** optional badge (Must go, First visit, Worth it, Vibe check, Skip) shown as an emoji overlay on the feed photo (migration 009).
- **Design polish:** Plus Jakarta Sans + Pretendard fonts, bolder icon strokes, warm gray text colors.

## Security / privacy design
- RLS enabled on every public table with per-operation policies (`supabase/migrations/003_rls.sql`).
- One visibility helper `can_view_post(post_id)` (SECURITY DEFINER, fixed `search_path`) used by posts, likes, comments and storage policies.
- Post photos in a **private** bucket; DB stores only the storage path; photos shown with short-lived signed URLs. Only avatars are public.
- Only the public anon key is used in the client, via env vars. `.env*` files are excluded from Git and from this zip.
- Post photos are cached by the CDN for 10 minutes, the same as the signed URL lifetime, so access ends quickly after an unfollow.
- Demo photos are stripped of all metadata (EXIF, GPS location) before upload, like the in-app compression.

## Security checklist results (`npm run test:security`)
Run on 2026-12-17 directly against the Supabase API with 3 accounts (A author, B follows A, C does not follow A).
The script creates a temporary followers-only post, photo, like, comment and private collection, runs every check, then deletes everything and restores the follows.

| # | Check | Result |
|---|-------|--------|
| 1 | C cannot see A's followers-only post (direct request, profile/feed, place panel) | PASS |
| 2 | C cannot open its photo (no signed URL, direct download fails, also after B opened it) | PASS |
| 3 | C cannot see, add or read likes / comments on it | PASS |
| 4 | B can see it; after B unfollows, B cannot (post, signed URL, direct download) | PASS |
| 5 | A's private collections are invisible to B and C | PASS |
| 6 | B cannot edit / delete A's posts, comments, collections or photo files | PASS |
| 7 | No double like, no double follow | PASS |
| 8 | `service_role` key not in the built frontend files | PASS |
| + | Logged-out visitor cannot read posts | PASS |

**30 passed, 0 failed.**

## Database migrations (`supabase/migrations/`)
1. `001_tables.sql` – tables, unique constraints, checks
2. `002_triggers.sql` – profile + "Unsorted" on sign-up, `updated_at`, first visit on publish, move places to "Unsorted" when a collection is deleted
3. `003_rls.sql` – RLS policies and `can_view_post`
4. `004_storage.sql` – private post-photo bucket, public avatar bucket, storage policies
5. `005_username_check.sql` – username availability check before sign-up
6. `006_api_grants.sql` – table grants for signed-in users (anon gets none)
7. `007_post_archive.sql` – post archive (`archived_at`)
8. `008_post_order_tip.sql` – optional order tip on posts
9. `009_post_badge.sql` – optional stamp badge on posts

Seed: `supabase/seed/restaurants.sql`

## Demo data
- 3 demo accounts with mutual follows: `minji_eats`, `jun_bites`, `sora_foodie` (passwords kept locally in `.env.demo.local`, not in Git).
- 24 posts from my own photos (8 per account), matched to seeded restaurants by food type, with likes and 10 comments. Two posts are followers-only.
- Posts are dated every 2-3 days from 2026-11-01 to 2026-12-16, so the feed and Memories calendar show steady use. Clients cannot set `created_at`, so `npm run seed:demo` generates `supabase/seed/demo_dates.sql`, which is run once in the Supabase SQL editor (touches only demo posts and their comments, likes and first visits).
- Photos are rotated upright, cropped, resized and stripped of all metadata (EXIF, GPS) before upload.
- Created with `npm run seed:demo` (`scripts/seed-demo.mjs`): uses only the anon key and signs in as each account, so all writes go through RLS. Safe to run again (no duplicates).

## Remaining work
- Not planned before the deadline: P2 #14 (photo thumbnails on map markers) and #16 (followers-visible collections).

## How to run
```
npm install
# create .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
npm run build          # production build
npm run test:security  # security checklist (needs .env.test.local with 3 test accounts)
npm run seed:demo      # demo data (needs .env.demo.local + demo-photos/posts.json)
```
Apply the SQL files in `supabase/migrations/` in order, then `supabase/seed/restaurants.sql`, in the Supabase SQL editor.
