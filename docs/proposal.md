# BITE – Product Proposal
### See it. Save it. Eat it.

Prepared by: Hyomin Lee
Course: Data & AI
Date: 2026/11/26

## 0. Project Constraints

This proposal is scoped for what one student can build, test, and deploy in about three weeks (deadline: December 17, 2026) using only free tools.

- Developer: one person (university student).
- Time: 21 days, from November 27 to the final project deadline on December 17, 2026.
- Cost: everything must be free. No paid APIs, no paid plans.
- No external restaurant, geocoding, or music APIs. Restaurant data is entered by hand, and users can add missing places themselves.
- UI language: English. Restaurant data: about 30 places across several Seoul neighborhoods.
- Map: OpenStreetMap tiles with a CSS grayscale filter.
- Scope: features not built in this version are listed in Section 5 (Out of Scope). Privacy rules are always enforced.

## 1. Project Overview

Product Name: BITE
Product Type: Social Food Discovery Web Application
Tagline: See it. Save it. Eat it.

BITE is a minimalist, photo-first social food discovery web app. Users share dining experiences, discover restaurants through people they follow, save places into collections, see them on a personal map, and record visits.

Core loop: Discover -> Save -> Visit -> Share

Positioning: existing tools such as photo-sharing apps with location tags and the list features in general map apps each cover part of this flow. BITE focuses on the combined loop in one place: a chronological feed from people you follow, one-tap saving, a map that separates "want to visit" from "visited", and a simple visit count.

## 2. Purpose and Problem Statement

### 2.1 Purpose
Create one place where users can discover, save, organize, and share food experiences through a small social network.

### 2.2 Problems to Address
1. Fragmented food discovery across social media, blogs, videos, and friends.
2. Difficulty remembering places seen online.
3. Weak personal organization of saved restaurants.
4. Limited social context: ratings from strangers instead of experiences from people the user knows.
5. Disconnected visit records.

### 2.3 Proposed Solution
Combine a social food feed, restaurant saving, collections, and a map with visit tracking. Discovery comes from people the user follows rather than anonymous reviews.

## 3. Target Users

Primary: young adults and university students (18-30) who find restaurants through social media and friends, like sharing food photos, and want a simple visual app.
Secondary: food enthusiasts who keep organized lists of places. Creator accounts are Future.

### Usage Scenarios
1. Discover: open the feed and browse posts from followed users.
2. Save: tap the bookmark on a post; the place goes to "Unsorted", and can be moved to a custom collection.
3. Plan: open the Map and view saved places, separated into Want to Visit and Visited.
4. Share: after a visit, upload a photo, select (or add) the restaurant, add an optional caption and rating, and publish.
5. Organize: open the profile to browse own posts, saved places, collections, and visit counts.

## 4. Core Feature Requirements

Navigation has four sections: Feed, Map, Post, Profile. Search is reached from an icon in the Feed header.

### 4.1 Authentication and Accounts
- Email and password registration and login (Supabase Auth).
- Unique username, short bio.
- Profile row and the default "Unsorted" collection are created automatically at signup (database trigger).
- Profile photo upload (avatars in a separate public bucket).
- Edit own profile.

All accounts are open: anyone signed in can follow anyone. Private accounts with follow approval are Future; the `follows.status` column is kept so they can be added later.

### 4.2 Follow System
- Follow and unfollow.
- Follower and following lists.
- Follow rows cannot be duplicated, and a user cannot follow themselves.

### 4.3 Social Feed
- One feed showing posts from followed users plus the user's own posts, newest first. No algorithmic ranking.
- Large photo, then restaurant name and branch directly below the photo, then caption and optional rating.
- Like, comment, and bookmark actions.
- Open the author's profile.
- Load 10 posts at a time (keyset pagination on created_at and id).
- Empty-feed state: prompt to find people to follow.
- A separate Close Friends feed view is Future (Section 5).

### 4.4 Restaurant Search, Selection, and Adding Places
Restaurant data comes from a hand-entered seed dataset (Section 11.1). There are no external APIs.

- Search places by name, branch, local-language name, or neighborhood. The full list (about 30 plus user-added) is loaded once and filtered in the browser, with autocomplete.
- Add a missing place: the user opens a map, drops a pin, and enters a name (and optional branch and cuisine). The place becomes available to everyone.
- Duplicate guard: before saving, warn if a place with a similar name exists within about 100 m.
- Validation: name length limit, coordinates in valid range.
- People search by username (simple ILIKE).
- Search tabs (All / Places / People). Searching posts is Future.

Search results must respect account and post visibility (post-related views only show posts the viewer can see).

### 4.5 Post Creation
- Choose a photo from the device (or camera where supported).
- Select a restaurant (search or add by pin).
- Optional caption; optional rating 1 to 5.
- Audience: Public or Followers.
- The whole flow fits on one screen; photo plus place is enough to publish.
- Photos are resized and compressed in the browser before upload. Allowed types: JPEG, PNG, WebP.
- Upload progress, error message, and retry on failure.
- Publishing a post records one visit for that place if the user has no visit for it yet (so the place appears as Visited).
- Delete own post (also deletes its image file).
- Edit caption and rating. created_at never changes; updated_at does.

### 4.6 Likes and Comments
- Like once per post; tapping again removes the like; total count shown.
- Add comments on posts the user can see; delete own comments.
- Edit own comment. List of users who liked a post.
- Replies and threads are Future.

### 4.7 Bookmarks and Collections
- Bookmark button saves a place to the default "Unsorted" collection in one tap.
- Create custom collections (for example Want to Try, Dessert Spots).
- Move a saved place to another collection. Remove a place from saved.
- Remember the post that led to the save (source_post_id). If that post is deleted, the link is cleared but the saved place stays.
- "Unsorted" is a system collection and cannot be deleted.
- Collections are Private by default (visible only to the owner).
- A place can belong to several collections.
- Collection visibility can be set to Followers. (Close Friends visibility is Future.)

### 4.8 Map and Visit Tracking
- Interactive map (Leaflet + OpenStreetMap). The base map is shown in grayscale with a CSS filter on the tile layer only, so markers keep their colors.
- The map shows the user's saved places and visited places.
- Different marker styles for Want to Visit and Visited.
- Filter by status and by collection.
- Tapping a marker opens a place panel: name, branch, address, visit count, collection, and the posts for that place that the viewer is allowed to see.
- "Mark as visited" adds one visit event with one tap. No date or review needed. The visit count is the number of events.
- Undo the last visit.
- Zoom-based thumbnails: at close zoom, markers in view switch from pins to a photo. One representative photo per place, chosen from posts the viewer can see (newest first), with an optional restaurant image as fallback. Only markers in the current map view are converted, to protect performance.
- No automatic location tracking.

### 4.9 User Profile
- Photo (default avatar if none), username, bio, post count, follower count, following count.
- Posts tab: photo grid.
- Places tab: collections, saved places, visit counts.
- Tagged tab is Future and is not shown.

### 4.10 Notifications
Future. Not included in this version.

## 5. Out of Scope (Future Development)

The following are documented but not built in this version:
Close Friends (feed, posts, collections), private accounts with follow approval, blocking, notifications, friend tagging and the Tagged tab, music information, post search, creator accounts, external restaurant/location APIs, push notifications, recommendations, account deletion with full storage cleanup.

## 6. Data Models and Database Structure

PostgreSQL via Supabase. All tables are in the public schema with Row Level Security enabled.

### 6.1 profiles
- id UUID, primary key, references auth.users (on delete cascade).
- username TEXT, unique, not null; length and character checks.
- bio TEXT.
- avatar_path TEXT.
- created_at TIMESTAMPTZ.
Created by a trigger on auth.users insert, which also creates the "Unsorted" collection.

### 6.2 follows
- id UUID.
- follower_id UUID, following_id UUID (both reference profiles, on delete cascade).
- status TEXT: pending, accepted, rejected. Currently always accepted (no approval step).
- created_at TIMESTAMPTZ.
- unique (follower_id, following_id); check (follower_id <> following_id).

### 6.3 restaurants
- id UUID.
- name TEXT (English or romanized name used for display).
- name_local TEXT, optional (Korean name, so search works in both).
- branch_name TEXT, optional.
- address TEXT, optional; neighborhood TEXT.
- latitude, longitude: NUMERIC with range checks.
- cuisine TEXT, optional.
- image_path TEXT, optional.
- created_by UUID, null for seed data.
- is_user_added BOOLEAN.
- external_id TEXT and source TEXT, nullable. Not used now; kept for a future API integration.
- created_at TIMESTAMPTZ.
Each branch is its own record. Update and delete are limited to the creator and only while no post uses the place.

### 6.4 posts
- id UUID.
- user_id UUID, restaurant_id UUID.
- image_path TEXT (path in storage, not a public URL).
- caption TEXT, optional; rating SMALLINT 1 to 5, optional.
- audience TEXT: public or followers. A third value, close_friends, is reserved for the future.
- created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ.
- created_at never changes when the post is edited.

### 6.5 collections
- id UUID, owner_id UUID, name TEXT.
- visibility TEXT: private (default) or followers.
- is_system BOOLEAN. The "Unsorted" collection is system, created at signup, cannot be deleted.
- unique (owner_id, name).
- cover image is optional and must come only from content the viewer is allowed to see (see 10.3).

### 6.6 saved_places
- id UUID, user_id UUID, restaurant_id UUID, collection_id UUID.
- source_post_id UUID, nullable, on delete set null.
- saved_at TIMESTAMPTZ.
- unique (user_id, restaurant_id, collection_id): a place can be saved in several collections, but only once per collection.

### 6.7 visit_events
- id UUID, user_id UUID, restaurant_id UUID, created_at TIMESTAMPTZ.
- The visit count is computed with COUNT over these rows.
- "Visited" means at least one event. Undo deletes the latest event.

### 6.8 likes
- id UUID, post_id UUID, user_id UUID, created_at.
- unique (post_id, user_id).

### 6.9 comments
- id UUID, post_id UUID, user_id UUID, content TEXT (length limit), created_at, updated_at.

### 6.10 Future tables
close_friends, blocks, post_tags, notifications, music_tracks.

### 6.11 State Machines

Follow relationship
- none -> accepted (user follows; no approval step)
- accepted -> none (user unfollows)
- Future: none -> pending -> accepted | rejected (private accounts)

Place status (per user)
- not on map -> Want to Visit (bookmark creates a saved place)
- Want to Visit -> Visited (first visit event, or first post at the place)
- Visited -> Visited (additional visit events increase the count)
- Visited -> Want to Visit (undo removes the last visit event and the count reaches 0, if the place is still saved)
- Want to Visit -> not on map (user removes the saved place)
- A visited place stays on the map as Visited even if it is unsaved.

Post
- draft (on device) -> uploading -> published
- uploading -> failed -> retry -> uploading
- published -> edited (caption/rating; created_at unchanged) -> published
- published -> deleted (post row and image file are removed)

Audience
- public | followers, selected at creation. Close Friends is Future.

## 7. Main User Workflows

### 7.1 Creating a Post
1. Open Post.
2. Pick or take a photo; the browser compresses it.
3. Search and select a place, or add it with a pin.
4. Optional caption and rating.
5. Choose audience (Public or Followers).
6. Publish: the image is uploaded to private storage, the post row is saved, and a first visit is recorded if none exists.

### 7.2 Discovering and Saving
1. Open Feed and see a post.
2. Tap the bookmark; the place goes to Unsorted.
3. Later, move it to a custom collection.
4. The place appears on the Map as Want to Visit.

### 7.3 Recording a Visit
1. Open Map and select a saved place.
2. Tap "Mark as visited".
3. A visit event is added; the count and marker update.

### 7.4 Interacting with a Post
Like or comment on a post the user can see; counts update.

## 8. UX Architecture and Interface Layout

### 8.1 Design Philosophy
Minimalist, photo-first, generous whitespace, consistent patterns, mobile-first.

### 8.2 Color System
Interface is monochrome. Food photos keep their colors. The map is the one intentional exception: grayscale base map, colored markers.

Light mode: background #FFFFFF, text and icons #171717, secondary text #888888, borders #EAEAEA.
Dark mode: background #171717, text #FFFFFF, secondary text #999999, borders #383838. Map tiles in dark mode can use an inverted grayscale filter.


### 8.3 Navigation
1. Feed: posts from followed users, search icon in the header.
2. Map: saved and visited places, filters, place panel.
3. Post (+): single-screen post creation.
4. Profile: info, counts, Posts and Places tabs.

### 8.4 Feed Post Layout
1. Author row.
2. Large photo.
3. Restaurant row directly below the photo (prominent, tappable).
4. Optional caption and rating.
5. Like, comment, bookmark actions.

### 8.5 Map Layout
Large map, grayscale tiles, colored markers, one style for Want to Visit and one for Visited, status filter, place panel with visit count and the viewer-visible posts for that place.

### 8.6 Responsive Design
Mobile: bottom navigation, full-width photos, touch-friendly controls. Desktop: centered content column, wider map panel.

### 8.7 Interface Language
English only. Keep all UI text in one constants file so the language could change later.

## 9. Recommended Technology Stack (all free)

- Frontend: React, Vite, Tailwind CSS, Lucide React icons.
- Backend: Supabase free plan (Auth, PostgreSQL, Storage, Row Level Security). No separate server.
- Map: Leaflet with OpenStreetMap tiles (see 11.4 for usage rules).
- Hosting: Vercel Hobby plan (free for personal, non-commercial use; check current terms).
- Tools: VS Code, Git and GitHub, browser dev tools, Supabase dashboard.
- Image resizing: browser Canvas API or a small free library; no paid image service.

## 10. Data Persistence and System Architecture

### 10.1 Persistence
Profiles, follows, posts, restaurants, likes, comments, saved places, collections, and visit events live in Supabase PostgreSQL. Photos live in Supabase Storage; the database stores storage paths, not public URLs.

### 10.2 Architecture
Browser app (React) talks directly to Supabase (Auth, database, Storage) using the public anon/publishable key. External data: OpenStreetMap tiles only.

### 10.3 Access Control and Privacy
Rules
- Users edit and delete only their own profile, posts, comments, likes, collections, saved places, and visit events.
- Private collections are visible only to the owner.
- Posts with audience Followers are visible only to the author and accepted followers. Public posts are visible to signed-in users.
- Likes, comments, like counts, and comment lists follow the visibility of their post.
- Restricted content must not be reachable by direct URL or by direct database request.

Implementation requirements
1. Enable RLS on every table. Write policies per table and operation.
2. Create one helper function, can_view_post(post_id), (SECURITY DEFINER, fixed search_path) and reuse it in the policies for posts, likes, comments, and storage. Wrap auth.uid() as (select auth.uid()) inside policies for better performance.
3. Post photos go in a PRIVATE bucket. A storage policy lets a user read an object only if can_view_post is true for the post that uses it. The app shows photos through short-lived signed URLs. Public buckets bypass access control for anyone holding the URL, so post photos must not be stored in one. Avatars may use a separate public bucket.
4. Views bypass RLS by default in Postgres. Any view must be created with security_invoker = on, or avoided.
5. A restaurant's representative photo and any collection cover must be chosen only from posts the current viewer can see.
6. The service_role key is never used in the browser or committed to Git. Only the public key is in the client; keys go in environment variables.
7. Fallback (only if time runs out): a public bucket with unguessable file names is acceptable for a demo only if the document and the demo clearly state that photo files are not access-controlled. This fallback is not the target.

## 11. Operational Considerations and Constraints

### 11.1 Restaurant Data
- About 30 places across several Seoul neighborhoods (for example Hongdae, Seongsu, Itaewon, Gangnam; choose areas you know well).
- Fields: name, local name, branch, address, neighborhood, latitude, longitude, cuisine.
- Collect coordinates from OpenStreetMap (data is free to use with attribution). Do not copy data from other map services.
- Store as a seed SQL file or CSV import.
- Users can add more places by pin (4.4). The dataset is demonstration data, not a live directory.

### 11.2 Demo Data (cold start)
A new user follows nobody, so the feed is empty. Create 3 demo accounts with mutual follows and about 15 posts, using your own photos or free-licensed images. Show the empty-feed prompt for new users.

### 11.3 Image Uploads and Free-tier Considerations
- Photos are compressed in the browser before upload to save storage and bandwidth. The feed loads 10 posts at a time and loads images lazily.
- Pause risk: free Supabase projects pause after a period of inactivity. Open the app regularly, and do a full check 2-3 days before any demo or grading. If paused, restore it from the dashboard and test again.

### 11.4 Map Rules
- Use the standard OSM tile URL over HTTPS with proper attribution. Do not strip the Referer header (blocked otherwise), do not bulk download tiles, and do not use it for heavy traffic. This setup is meant for demo and small-scale use.
- Grayscale: apply the CSS filter to the tile pane only.
- If the tile server ever blocks the app, switch to another free tile provider after reading its terms.
- No live location tracking. Places use stored coordinates.

### 11.5 Security and Reliability
- Validate inputs (lengths, ranges, file types and sizes).
- Use unique constraints to prevent duplicate follows, likes, and saves.
- Visit recording: insert one event row per tap. Disable the button briefly to avoid accidental double taps.
- Show loading, empty, and error states for every asynchronous action.
- Deleting a post also deletes its image file. Full account deletion is Future.
- User-added places are visible to everyone; moderation is out of scope and is a known limitation.

### 11.6 Edge Cases

- Upload fails: no post row is created; if the post row fails after upload, the orphan image file is deleted. The user can retry.
- Invalid file: unsupported type or oversized file is rejected before upload.
- Duplicate actions: duplicate follow, like, or saved place is blocked by unique constraints; the interface treats repeated taps as idempotent.
- Double tap on "Mark as visited": the button is disabled briefly; one confirmed tap creates one visit event.
- Source post deleted: the saved place remains and source_post_id is cleared.
- Post deleted: its likes and comments are deleted, and its image file is removed.
- Unfollow: followers-only posts disappear from the former follower's feed; signed image URLs are short-lived, so access ends when they expire.
- Duplicate user-added place: a warning is shown when a similar name exists within about 100 m.
- Place with posts: its creator cannot delete or edit it.
- Collections: "Unsorted" cannot be deleted. Deleting a custom collection moves its places to "Unsorted".
- Empty states: empty feed, no saved places, no posts, and no search results each show a message and a next action.
- Unauthorized access: direct URL or API requests for restricted content are denied by database and storage policies.
- Backend paused (free plan inactivity): the app shows a clear error state; the project is restored from the dashboard.

## 12. Testing and Evaluation

### 12.1 Functional Testing
Register and log in; edit profile; follow; create posts with photo and place; add a place by pin; posts appear in the right feed; like and comment; bookmark and move places; saved and visited places appear on the map; visit count increases by one per tap.

### 12.2 Privacy Testing (three accounts: A author, B follower of A, C not following A)
1. C cannot see A's Followers-only post in feed, profile, place panel, or by direct request.
2. C cannot open the image file of that post (signed URL not issued; direct path fails).
3. C cannot see likes or comments on it.
4. B can see it; after B unfollows, B cannot.
5. A's Private collections are not visible to B or C.
6. B cannot edit or delete A's posts, comments, or collections.
7. A user cannot like the same post twice or follow the same user twice.
8. All checks are done against the database/API directly (not only through the interface), and the service_role key is not present in the built frontend files.

### 12.3 Usability Testing (informal)
Ask 3 to 5 people to: publish a post, add a missing place, save a place, and mark a visit. Record time and confusion points.

### 12.4 Design Evaluation
Monochrome consistency, photo prominence, typography and spacing, icon consistency, mobile layout quality, map readability (marker contrast on gray tiles).

### 12.5 Success Criteria
- Publishing a post takes about 30 seconds or less on the first try after a short orientation.
- All privacy cases in 12.2 pass.
- No failed upload leaves a post without a photo.
- The app works on one desktop browser and one mobile browser.
- It is deployed and reachable on a public URL on demo day.

## 13. Expected Outcome

A deployed, free-to-run web application that demonstrates how a chronological social feed, restaurant saving, collections, and map-based visit tracking can form a single food discovery experience. The project shows practical use of frontend development, relational data modeling, authentication, private file storage, database-level access control, and interactive map integration.

Future work follows the list in Section 5.

BITE. See it. Save it. Eat it.
