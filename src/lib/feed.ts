import { POST_PHOTO_BUCKET } from './createPost'
import { supabase } from './supabaseClient'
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
  rating: number | null
  audience: Audience
  created_at: string
  image_path: string
  author: { username: string; avatar_path: string | null } | null
  restaurant: { id: string; name: string; branch_name: string | null } | null
}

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
    .select(
      'id, user_id, caption, rating, audience, created_at, image_path, ' +
        'author:profiles(username, avatar_path), ' +
        'restaurant:restaurants(id, name, branch_name)',
    )
    .in('user_id', ids)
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

  // Signed URLs for the private photos (one request for the whole page).
  const urls = new Map<string, string>()
  if (pageRows.length > 0) {
    const { data: signed } = await supabase.storage
      .from(POST_PHOTO_BUCKET)
      .createSignedUrls(
        pageRows.map((r) => r.image_path),
        SIGNED_URL_SECONDS,
      )
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
    }
  }

  const posts: FeedPost[] = pageRows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    caption: r.caption,
    rating: r.rating,
    audience: r.audience,
    created_at: r.created_at,
    image_path: r.image_path,
    image_url: urls.get(r.image_path) ?? null,
    author: {
      username: r.author!.username,
      avatar_url: r.author!.avatar_path
        ? supabase.storage.from(AVATAR_BUCKET).getPublicUrl(r.author!.avatar_path).data.publicUrl
        : null,
    },
    restaurant: r.restaurant!,
  }))

  const last = rows[FEED_PAGE_SIZE - 1]
  return {
    posts,
    nextCursor: hasMore && last ? { created_at: last.created_at, id: last.id } : null,
  }
}
