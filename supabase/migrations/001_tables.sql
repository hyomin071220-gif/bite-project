-- 001_tables.sql
-- All BITE tables, with unique constraints and checks.
-- RLS and policies are in 003_rls.sql.

-- ---------------------------------------------------------------
-- profiles: one row per auth user (created by trigger in 002)
-- ---------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique
              check (username ~ '^[a-z0-9_]{3,20}$'),
  bio         text check (char_length(bio) <= 160),
  avatar_path text check (char_length(avatar_path) <= 300),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- follows: status kept for future follow approval; always 'accepted' now
-- ---------------------------------------------------------------
create table public.follows (
  id           uuid primary key default gen_random_uuid(),
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'accepted'
               check (status in ('pending', 'accepted', 'rejected')),
  created_at   timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

-- ---------------------------------------------------------------
-- restaurants: seed data (created_by null) + user-added places
-- ---------------------------------------------------------------
create table public.restaurants (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(trim(name)) between 1 and 100),
  name_local    text check (char_length(name_local) <= 100),
  branch_name   text check (char_length(branch_name) <= 100),
  address       text check (char_length(address) <= 200),
  neighborhood  text check (char_length(neighborhood) <= 50),
  latitude      numeric(9, 6) not null check (latitude between -90 and 90),
  longitude     numeric(9, 6) not null check (longitude between -180 and 180),
  cuisine       text check (char_length(cuisine) <= 50),
  image_path    text check (char_length(image_path) <= 300),
  created_by    uuid references public.profiles (id) on delete set null,
  is_user_added boolean not null default false,
  external_id   text,  -- unused; reserved for a future API integration
  source        text,  -- unused; reserved for a future API integration
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- posts: image_path is a path in the PRIVATE bucket, never a public URL
-- audience: 'public' | 'followers' ('close_friends' is reserved for the
-- future and intentionally NOT allowed by the check yet)
-- ---------------------------------------------------------------
create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete restrict,
  image_path    text not null unique check (char_length(image_path) <= 300),
  caption       text check (char_length(caption) <= 500),
  rating        smallint check (rating between 1 and 5),
  audience      text not null default 'public'
                check (audience in ('public', 'followers')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- Feed keyset pagination on (created_at, id)
create index posts_feed_idx on public.posts (created_at desc, id desc);
create index posts_user_feed_idx on public.posts (user_id, created_at desc, id desc);
create index posts_restaurant_idx on public.posts (restaurant_id, created_at desc);

-- ---------------------------------------------------------------
-- collections: "Unsorted" is the system collection (one per user)
-- ---------------------------------------------------------------
create table public.collections (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 50),
  visibility text not null default 'private'
             check (visibility in ('private', 'followers')),
  is_system  boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);
create unique index collections_one_system_per_owner
  on public.collections (owner_id) where is_system;

-- ---------------------------------------------------------------
-- saved_places: a place can be in several collections, once per collection
-- ---------------------------------------------------------------
create table public.saved_places (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  restaurant_id  uuid not null references public.restaurants (id) on delete cascade,
  collection_id  uuid not null references public.collections (id) on delete cascade,
  source_post_id uuid references public.posts (id) on delete set null,
  saved_at       timestamptz not null default now(),
  unique (user_id, restaurant_id, collection_id)
);
create index saved_places_collection_idx on public.saved_places (collection_id);

-- ---------------------------------------------------------------
-- visit_events: visit count = COUNT(*); visited = at least one row
-- ---------------------------------------------------------------
create table public.visit_events (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index visit_events_user_place_idx
  on public.visit_events (user_id, restaurant_id, created_at desc);

-- ---------------------------------------------------------------
-- likes
-- ---------------------------------------------------------------
create table public.likes (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- ---------------------------------------------------------------
-- comments
-- ---------------------------------------------------------------
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  content    text not null check (char_length(trim(content)) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);
