import { supabase } from './supabaseClient'
import type { Audience } from './types'

export const POST_PHOTO_BUCKET = 'post-photos'
export const MAX_CAPTION_LENGTH = 500
export const MAX_ORDER_TIP_LENGTH = 300

export type NewPost = {
  userId: string
  restaurantId: string
  image: Blob // already compressed JPEG
  caption: string
  orderTip: string // empty = no tip
  rating: number | null
  audience: Audience
}

export type PublishStep = 'uploading' | 'saving'

// 1) upload the photo to the PRIVATE bucket, 2) insert the post row.
// If step 2 fails, the uploaded file is deleted so no orphan image is left.
// The DB trigger records the first visit for this place.
export async function publishPost(
  post: NewPost,
  onStep: (step: PublishStep) => void,
): Promise<string> {
  // Path must start with the user's id (storage + posts policies check this).
  const path = `${post.userId}/${crypto.randomUUID()}.jpg`

  onStep('uploading')
  const { error: uploadError } = await supabase.storage
    .from(POST_PHOTO_BUCKET)
    .upload(path, post.image, { contentType: 'image/jpeg', upsert: false })
  if (uploadError) throw uploadError

  onStep('saving')
  const caption = post.caption.trim()
  const orderTip = post.orderTip.trim()
  const { data, error: insertError } = await supabase
    .from('posts')
    .insert({
      user_id: post.userId,
      restaurant_id: post.restaurantId,
      image_path: path, // storage path, never a public URL
      caption: caption === '' ? null : caption,
      order_tip: orderTip === '' ? null : orderTip, // only saved when written
      rating: post.rating,
      audience: post.audience,
    })
    .select('id')
    .single()

  if (insertError || !data) {
    await supabase.storage.from(POST_PHOTO_BUCKET).remove([path])
    throw insertError ?? new Error('Post was not saved')
  }
  return data.id
}
