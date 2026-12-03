import { POST_PHOTO_BUCKET } from './createPost'
import { supabase } from './supabaseClient'

// Edit caption and rating of my post. created_at stays; a DB trigger bumps updated_at.
export async function updatePost(
  postId: string,
  caption: string,
  rating: number | null,
): Promise<{ caption: string | null; rating: number | null }> {
  const trimmed = caption.trim()
  const { data, error } = await supabase
    .from('posts')
    .update({ caption: trimmed === '' ? null : trimmed, rating })
    .eq('id', postId)
    .select('caption, rating')
    .single() // fails if RLS hid the row (not my post)
  if (error) throw error
  return data
}

// Delete my post, then its photo file. Likes and comments go with it (ON DELETE CASCADE);
// saved places keep the place but lose the link to this post (ON DELETE SET NULL).
export async function deletePost(postId: string, imagePath: string): Promise<void> {
  const { data, error } = await supabase.from('posts').delete().eq('id', postId).select('id')
  if (error) throw error
  // RLS turns "not my post" into "0 rows deleted" instead of an error.
  if (!data || data.length === 0) throw new Error('Post was not deleted')

  // The row is gone, so the photo can no longer be shown. Remove the file too.
  // If this fails, the post is still deleted; the leftover file is never served.
  await supabase.storage.from(POST_PHOTO_BUCKET).remove([imagePath])
}

// Archive (hide from everyone else) or unarchive my post. Nothing is deleted.
export async function setPostArchived(postId: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('posts')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', postId)
    .select('id')
    .single() // fails if RLS hid the row (not my post)
  if (error) throw error
}
