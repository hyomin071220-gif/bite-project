import { POST_PHOTO_BUCKET } from './createPost'
import { supabase } from './supabaseClient'
import type { Badge } from './badges'
import type { Audience, FeedPost } from './types'

export const FEED_PAGE_SIZE = 10
export const SIGNED_URL_SECONDS = 600 // photos are viewable for 10 minutes per URL
const AVATAR_BUCKET = 'avatars'

// Position of the last post already shown; the next page starts after it.
export type FeedCursor = { created_at: string; id: string }

type Row = {
  id: string
  user_id: string
  caption: string | null
  order_tip: string | null
  badge: Badge | null
  rating: number | null
  audience: Audience
  created_at: string
  image_path: string
  archived_at: string | null
  author: { username: string; avatar_path: string | null } | null
  restaurant: { id: string; name: string; branch_name: string | null } | null
  like_count: { count: number }[]
  comment_count: { count: number }[]
}

// Columns needed to show a post card.
const POST_SELECT =
  'id, user_id, caption, order_tip, badge, rating, audience, created_at, image_path, archived_at, ' +
  'author:profiles(username, avatar_path), ' +
  'restaurant:restaurants(id, name, branch_name), ' +
  'like_count:likes(count), comment_count:comments(count)'

// Ids whose posts belong in my feed: people I follow + me.
async function feedUserIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', userId)
    .eq('status', 'accepted')
  if (error) throw error
  return [userId, ...(data ?? []).map((f) => f.following_id as string)]
}

// One page of the feed, newest first, keyset on (created_at, id).
// RLS (can_view_post) still decides which posts are actually returned.
export async function fetchFeedPage(
  userId: string,
  cursor: FeedCursor | null,
): Promise<{ posts: FeedPost[]; nextCursor: FeedCursor | null }> {
  const ids = await feedUserIds(userId)

  let query = supabase
    .from('posts')
    .select(POST_SELECT)
    .in('user_id', ids)
    .is('archived_at', null) // my archived posts stay out of the feed
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(FEED_PAGE_SIZE + 1) // one extra row tells us if there is a next page

  if (cursor) {
    query = query.or(
      `created_at.lt."${cursor.created_at}",` +
        `and(created_at.eq."${cursor.created_at}",id.lt.${cursor.id})`,
    )
  }

  const { data, error } = await query
  if (error) throw error
  const rows = (data ?? []) as unknown as Row[]
  const hasMore = rows.length > FEED_PAGE_SIZE
  const pageRows = rows.slice(0, FEED_PAGE_SIZE).filter((r) => r.author && r.restaurant)

  const posts = await toFeedPosts(pageRows, userId)

  const last = rows[FEED_PAGE_SIZE - 1]
  return {
    posts,
    nextCursor: hasMore && last ? { created_at: last.created_at, id: last.id } : null,
  }
}

// Rows -> FeedPost: signed photo URLs, my likes, author avatar. Rows need POST_SELECT columns.
async function toFeedPosts(rows: Row[], userId: string): Promise<FeedPost[]> {
  // Signed URLs for the private photos (one request for the whole page).
  const urls = new Map<string, string>()
  if (rows.length > 0) {
    const { data: signed } = await supabase.storage
      .from(POST_PHOTO_BUCKET)
      .createSignedUrls(
        rows.map((r) => r.image_path),
        SIGNED_URL_SECONDS,
      )
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
    }
  }

  // Which of these posts I have liked (one request for the whole page).
  const likedIds = new Set<string>()
  if (rows.length > 0) {
    const { data: mine, error: likeError } = await supabase
      .from('likes')
      .select('post_id')
      .eq('user_id', userId)
      .in(
        'post_id',
        rows.map((r) => r.id),
      )
    if (likeError) throw likeError
    for (const l of mine ?? []) likedIds.add(l.post_id as string)
  }

  const posts: FeedPost[] = rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    caption: r.caption,
    order_tip: r.order_tip,
    badge: r.badge,
    rating: r.rating,
    audience: r.audience,
    created_at: r.created_at,
    image_path: r.image_path,
    image_url: urls.get(r.image_path) ?? null,
    archived: r.archived_at !== null,
    author: {
      username: r.author!.username,
      avatar_url: r.author!.avatar_path
        ? supabase.storage.from(AVATAR_BUCKET).getPublicUrl(r.author!.avatar_path).data.publicUrl
        : null,
    },
    restaurant: r.restaurant!,
    like_count: r.like_count[0]?.count ?? 0,
    comment_count: r.comment_count[0]?.count ?? 0,
    liked_by_me: likedIds.has(r.id),
  }))
  return posts
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// One post as a card, or null if it does not exist or I may not see it (RLS).
export async function fetchPostById(userId: string, postId: string): Promise<FeedPost | null> {
  if (!UUID.test(postId)) return null
  const { data, error } = await supabase.from('posts').select(POST_SELECT).eq('id', postId).maybeSingle()
  if (error) throw error
  const row = data as unknown as Row | null
  if (!row || !row.author || !row.restaurant) return null
  const [post] = await toFeedPosts([row], userId)
  return post ?? null
}

const RANGE_LIMIT = 200 // more than anyone posts in a month

// My posts created in [fromIso, toIso), newest first, as full cards (memories calendar).
// Archived posts are included: the calendar is a private view.
export async function fetchMyPostsBetween(
  userId: string,
  fromIso: string,
  toIso: string,
): Promise<FeedPost[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('user_id', userId)
    .gte('created_at', fromIso)
    .lt('created_at', toIso)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(RANGE_LIMIT)
  if (error) throw error
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.author && r.restaurant)
  return toFeedPosts(rows, userId)
}
