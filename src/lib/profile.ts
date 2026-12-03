import { POST_PHOTO_BUCKET } from './createPost'
import { SIGNED_URL_SECONDS, type FeedCursor } from './feed'
import { compressAvatar } from './imageCompression'
import { supabase } from './supabaseClient'
import type { Profile } from './types'

export const GRID_PAGE_SIZE = 12 // 4 rows of 3
const AVATAR_BUCKET = 'avatars'
const PROFILE_COLUMNS = 'id, username, bio, avatar_path, created_at'

// A post in the profile grid (thumbnail only).
export type GridPost = { id: string; image_url: string | null }

// Number of this user's posts that I can see (RLS filters followers-only posts).
// Archived posts are not counted.
export async function fetchPostCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('archived_at', null)
  if (error) throw error
  return count ?? 0
}

// One page of a user's posts, newest first, keyset on (created_at, id) like the feed.
// archived = true lists my archived posts instead (others never get them, RLS).
export async function fetchGridPage(
  userId: string,
  cursor: FeedCursor | null,
  archived = false,
): Promise<{ posts: GridPost[]; nextCursor: FeedCursor | null }> {
  let query = supabase
    .from('posts')
    .select('id, image_path, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(GRID_PAGE_SIZE + 1)
  query = archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null)
  if (cursor) {
    query = query.or(
      `created_at.lt."${cursor.created_at}",` +
        `and(created_at.eq."${cursor.created_at}",id.lt.${cursor.id})`,
    )
  }
  const { data, error } = await query
  if (error) throw error
  const rows = data ?? []
  const pageRows = rows.slice(0, GRID_PAGE_SIZE)

  const urls = new Map<string, string>()
  if (pageRows.length > 0) {
    const { data: signed } = await supabase.storage.from(POST_PHOTO_BUCKET).createSignedUrls(
      pageRows.map((r) => r.image_path as string),
      SIGNED_URL_SECONDS,
    )
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
    }
  }

  const last = pageRows[pageRows.length - 1]
  return {
    posts: pageRows.map((r) => ({ id: r.id as string, image_url: urls.get(r.image_path as string) ?? null })),
    nextCursor:
      rows.length > GRID_PAGE_SIZE && last
        ? { created_at: last.created_at as string, id: last.id as string }
        : null,
  }
}

// Compress, upload to "<my id>/avatar-<time>.jpg", save the path, then delete the old file.
// A new file name each time so browsers do not keep showing the cached old photo.
export async function uploadAvatar(profile: Profile, file: File): Promise<Profile> {
  const blob = await compressAvatar(file)
  const path = `${profile.id}/avatar-${Date.now()}.jpg`

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (uploadError) throw uploadError

  const { data, error } = await supabase
    .from('profiles')
    .update({ avatar_path: path })
    .eq('id', profile.id)
    .select(PROFILE_COLUMNS)
    .single()
  if (error || !data) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]) // no orphan file
    throw error ?? new Error('Profile update failed')
  }

  if (profile.avatar_path) {
    // Best effort: an old file left behind is harmless.
    await supabase.storage.from(AVATAR_BUCKET).remove([profile.avatar_path])
  }
  return data
}
