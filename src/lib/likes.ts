import { avatarUrl, type FollowUser } from './follows'
import { supabase } from './supabaseClient'

// Postgres error code for a unique-constraint violation.
const UNIQUE_VIOLATION = '23505'

// Like a post. Liking twice is treated as success (unique constraint).
export async function likePost(userId: string, postId: string): Promise<void> {
  const { error } = await supabase.from('likes').insert({ post_id: postId, user_id: userId })
  if (error && error.code !== UNIQUE_VIOLATION) throw error
}

// Remove my like. Removing a like that is not there is a no-op.
export async function unlikePost(userId: string, postId: string): Promise<void> {
  const { error } = await supabase
    .from('likes')
    .delete()
    .eq('post_id', postId)
    .eq('user_id', userId)
  if (error) throw error
}

type LikerRow = {
  person: { id: string; username: string; bio: string | null; avatar_path: string | null } | null
}

// People who liked a post, newest first. RLS returns nothing if I cannot see the post.
export async function fetchLikers(postId: string): Promise<FollowUser[]> {
  const { data, error } = await supabase
    .from('likes')
    .select('person:profiles(id, username, bio, avatar_path)')
    .eq('post_id', postId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as LikerRow[])
    .map((r) => r.person)
    .filter((p): p is NonNullable<LikerRow['person']> => p !== null)
    .map((p) => ({ id: p.id, username: p.username, bio: p.bio, avatar_url: avatarUrl(p.avatar_path) }))
}
