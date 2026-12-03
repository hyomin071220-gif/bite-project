import { avatarUrl } from './follows'
import { supabase } from './supabaseClient'
import type { PostComment } from './types'

export const COMMENT_MAX = 500 // same limit as the DB check
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The post a comment page belongs to (author + caption), or null if I cannot see it.
export type PostHeader = {
  id: string
  caption: string | null
  author: { username: string; avatar_url: string | null }
}

type CommentRow = Omit<PostComment, 'author'> & {
  author: { username: string; avatar_path: string | null } | null
}

const COMMENT_COLUMNS =
  'id, post_id, user_id, content, created_at, updated_at, author:profiles(username, avatar_path)'

function toComment(r: CommentRow): PostComment | null {
  if (!r.author) return null
  const { author, ...rest } = r
  return { ...rest, author: { username: author.username, avatar_url: avatarUrl(author.avatar_path) } }
}

// RLS (can_view_post) hides posts I am not allowed to see, so null means "not available".
export async function fetchPostHeader(postId: string): Promise<PostHeader | null> {
  if (!UUID.test(postId)) return null // a typo in the URL is "not available", not an error
  const { data, error } = await supabase
    .from('posts')
    .select('id, caption, author:profiles(username, avatar_path)')
    .eq('id', postId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as {
    id: string
    caption: string | null
    author: { username: string; avatar_path: string | null } | null
  }
  if (!row.author) return null
  return {
    id: row.id,
    caption: row.caption,
    author: { username: row.author.username, avatar_url: avatarUrl(row.author.avatar_path) },
  }
}

// All comments of a post, oldest first (like a conversation).
export async function fetchComments(postId: string): Promise<PostComment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select(COMMENT_COLUMNS)
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return ((data ?? []) as unknown as CommentRow[])
    .map(toComment)
    .filter((c): c is PostComment => c !== null)
}

export async function addComment(userId: string, postId: string, content: string): Promise<PostComment> {
  const { data, error } = await supabase
    .from('comments')
    .insert({ post_id: postId, user_id: userId, content: content.trim() })
    .select(COMMENT_COLUMNS)
    .single()
  if (error) throw error
  const comment = toComment(data as unknown as CommentRow)
  if (!comment) throw new Error('Comment author missing')
  return comment
}

// Edit my comment. RLS blocks editing anyone else's.
export async function editComment(commentId: string, content: string): Promise<PostComment> {
  const { data, error } = await supabase
    .from('comments')
    .update({ content: content.trim() })
    .eq('id', commentId)
    .select(COMMENT_COLUMNS)
    .single()
  if (error) throw error
  const comment = toComment(data as unknown as CommentRow)
  if (!comment) throw new Error('Comment author missing')
  return comment
}

// Delete my comment. RLS blocks deleting anyone else's.
export async function deleteComment(commentId: string): Promise<void> {
  const { error } = await supabase.from('comments').delete().eq('id', commentId)
  if (error) throw error
}
