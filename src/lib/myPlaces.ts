import { POST_PHOTO_BUCKET } from './createPost'
import { SIGNED_URL_SECONDS } from './feed'
import { supabase } from './supabaseClient'
import type { PlacePost } from './types'

export const PLACE_POSTS_LIMIT = 9

// What I saved (restaurant -> collection names) and how often I visited each place.
export type MyPlacesData = {
  saved: Map<string, string[]>
  visits: Map<string, number>
}

type SavedRow = { restaurant_id: string; collection: { name: string } | null }

export async function fetchMyPlaces(userId: string): Promise<MyPlacesData> {
  const [savedRes, visitRes] = await Promise.all([
    supabase
      .from('saved_places')
      .select('restaurant_id, collection:collections(name)')
      .eq('user_id', userId),
    supabase.from('visit_events').select('restaurant_id').eq('user_id', userId),
  ])
  if (savedRes.error) throw savedRes.error
  if (visitRes.error) throw visitRes.error

  const saved = new Map<string, string[]>()
  for (const row of (savedRes.data ?? []) as unknown as SavedRow[]) {
    const names = saved.get(row.restaurant_id) ?? []
    if (row.collection) names.push(row.collection.name)
    saved.set(row.restaurant_id, names)
  }

  // Visit count = number of visit_events rows per place.
  const visits = new Map<string, number>()
  for (const row of visitRes.data ?? []) {
    const id = row.restaurant_id as string
    visits.set(id, (visits.get(id) ?? 0) + 1)
  }
  return { saved, visits }
}

// One tap = one visit event.
export async function addVisit(userId: string, restaurantId: string): Promise<void> {
  const { error } = await supabase
    .from('visit_events')
    .insert({ user_id: userId, restaurant_id: restaurantId })
  if (error) throw error
}

// Undo: delete my latest visit event for this place.
export async function undoLastVisit(userId: string, restaurantId: string): Promise<void> {
  const { data, error } = await supabase
    .from('visit_events')
    .select('id')
    .eq('user_id', userId)
    .eq('restaurant_id', restaurantId)
    .is('archived_at', null) // others never get archived posts; hide my own too
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw error
  const latest = data?.[0]
  if (!latest) return
  const { error: deleteError } = await supabase.from('visit_events').delete().eq('id', latest.id)
  if (deleteError) throw deleteError
}

type PostRow = { id: string; image_path: string; author: { username: string } | null }

// Newest posts at this place. RLS (can_view_post) returns only posts I may see.
export async function fetchPlacePosts(restaurantId: string): Promise<PlacePost[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('id, image_path, author:profiles(username)')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PLACE_POSTS_LIMIT)
  if (error) throw error
  const rows = (data ?? []) as unknown as PostRow[]
  if (rows.length === 0) return []

  const { data: signed } = await supabase.storage.from(POST_PHOTO_BUCKET).createSignedUrls(
    rows.map((r) => r.image_path),
    SIGNED_URL_SECONDS,
  )
  const urls = new Map<string, string>()
  for (const s of signed ?? []) {
    if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
  }

  return rows.map((r) => ({
    id: r.id,
    username: r.author?.username ?? '',
    image_url: urls.get(r.image_path) ?? null,
  }))
}
