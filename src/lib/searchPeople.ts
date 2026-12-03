import { avatarUrl, type FollowUser } from './follows'
import { supabase } from './supabaseClient'

export const PEOPLE_LIMIT = 20

// Usernames are lowercase letters, numbers and underscore. Turn "@Minji " into "minji".
// Returns '' when the text cannot match any username (no request needed).
export function normalizeUsernameQuery(text: string): string {
  const q = text.trim().replace(/^@+/, '').toLowerCase()
  return /^[a-z0-9_]+$/.test(q) ? q : ''
}

// People whose username contains the query (case-insensitive).
// Usernames that start with the query come first.
export async function searchPeople(query: string): Promise<FollowUser[]> {
  const q = normalizeUsernameQuery(query)
  if (!q) return []
  const pattern = `%${q.replace(/_/g, '\\_')}%` // "_" is a wildcard in ILIKE

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, bio, avatar_path')
    .ilike('username', pattern)
    .order('username')
    .limit(PEOPLE_LIMIT)
  if (error) throw error

  return (data ?? [])
    .map((p) => ({ id: p.id, username: p.username, bio: p.bio, avatar_url: avatarUrl(p.avatar_path) }))
    .sort((a, b) => Number(b.username.startsWith(q)) - Number(a.username.startsWith(q)))
}
