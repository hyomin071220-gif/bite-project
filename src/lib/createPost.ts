import { supabase } from './supabaseClient'
import type { Badge } from './badges'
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
  badge: Badge | null
  rating: number | null
  audience: Audience
}

export type PublishStep = 'uploading' | 'saving'

// Random v4 UUID for the file name. crypto.randomUUID() only exists on HTTPS pages
// or localhost, so on plain-HTTP pages (e.g. testing on a phone over Wi-Fi) build one
// from crypto.getRandomValues(), which works everywhere.
function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40 // version 4
  b[8] = (b[8]! & 0x3f) | 0x80 // variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// 1) upload the photo to the PRIVATE bucket, 2) insert the post row.
// If step 2 fails, the uploaded file is deleted so no orphan image is left.
// The DB trigger records the first visit for this place.
export async function publishPost(
  post: NewPost,
  onStep: (step: PublishStep) => void,
): Promise<string> {
  // Path must start with the user's id (storage + posts policies check this).
  const path = `${post.userId}/${randomId()}.jpg`

  onStep('uploading')
  const { error: uploadError } = await supabase.storage
    .from(POST_PHOTO_BUCKET)
    .upload(path, post.image, {
      contentType: 'image/jpeg',
      upsert: false,
      // CDN keeps a copy per viewer for this long; match the signed URL lifetime (10 min)
      // so someone who unfollows loses access to a photo they already opened just as fast.
      cacheControl: '600',
    })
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
      badge: post.badge,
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
