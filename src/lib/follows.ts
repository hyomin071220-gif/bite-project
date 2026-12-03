import { supabase } from './supabaseClient'
import type { Profile } from './types'

// Postgres error code for a unique-constraint violation.
const UNIQUE_VIOLATION = '23505'
const AVATAR_BUCKET = 'avatars'

export type FollowListKind = 'followers' | 'following'

// A person in a follower / following list.
export type FollowUser = {
  id: string
  username: string
  bio: string | null
  avatar_url: string | null
}

export type FollowCounts = { followers: number; following: number }

// Public URL of an avatar (avatars live in a public bucket).
export function avatarUrl(path: string | null): string | null {
  if (!path) return null
  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl
}

// Profile by username, or null if no such user.
export async function fetchProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, bio, avatar_path, created_at')
    .eq('username', username)
    .maybeSingle()
  if (error) throw error
  return data
}

// Follower and following counts of one user.
export async function fetchFollowCounts(userId: string): Promise<FollowCounts> {
  const [followers, following] = await Promise.all([
    supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', userId)
      .eq('status', 'accepted'),
    supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', userId)
      .eq('status', 'accepted'),
  ])
  if (followers.error) throw followers.error
  if (following.error) throw following.error
  return { followers: followers.count ?? 0, following: following.count ?? 0 }
}

// Does `me` follow `targetId`?
export async function fetchIsFollowing(me: string, targetId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('follows')
    .select('id')
    .eq('follower_id', me)
    .eq('following_id', targetId)
    .maybeSingle()
  if (error) throw error
  return data !== null
}

// Follow. Following twice is treated as success (unique constraint).
export async function follow(me: string, targetId: string): Promise<void> {
  const { error } = await supabase
    .from('follows')
    .insert({ follower_id: me, following_id: targetId })
  if (error && error.code !== UNIQUE_VIOLATION) throw error
}

// Unfollow. Unfollowing someone I don't follow is a no-op.
export async function unfollow(me: string, targetId: string): Promise<void> {
  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', me)
    .eq('following_id', targetId)
  if (error) throw error
}

type ListRow = {
  person: { id: string; username: string; bio: string | null; avatar_path: string | null } | null
}

// People who follow userId ('followers') or whom userId follows ('following'), newest first.
export async function fetchFollowList(userId: string, kind: FollowListKind): Promise<FollowUser[]> {
  // follows has two links to profiles, so name the one to join through.
  const join =
    kind === 'followers'
      ? 'person:profiles!follows_follower_id_fkey(id, username, bio, avatar_path)'
      : 'person:profiles!follows_following_id_fkey(id, username, bio, avatar_path)'
  const filterColumn = kind === 'followers' ? 'following_id' : 'follower_id'

  const { data, error } = await supabase
    .from('follows')
    .select(join)
    .eq(filterColumn, userId)
    .eq('status', 'accepted')
    .order('created_at', { ascending: false })
  if (error) throw error

  return ((data ?? []) as unknown as ListRow[])
    .map((r) => r.person)
    .filter((p): p is NonNullable<ListRow['person']> => p !== null)
    .map((p) => ({ id: p.id, username: p.username, bio: p.bio, avatar_url: avatarUrl(p.avatar_path) }))
}
