import { supabase } from './supabaseClient'

// Postgres error code for a unique-constraint violation.
const UNIQUE_VIOLATION = '23505'

// Ids of every restaurant I have saved (in any collection).
export async function fetchSavedRestaurantIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('restaurant_id')
    .eq('user_id', userId)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.restaurant_id as string))
}

// My system collection "Unsorted" (created by the signup trigger).
async function fetchUnsortedId(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('collections')
    .select('id')
    .eq('owner_id', userId)
    .eq('is_system', true)
    .single()
  if (error) throw error
  return data.id as string
}

// One-tap save into "Unsorted". Saving twice is treated as success.
export async function savePlace(
  userId: string,
  restaurantId: string,
  sourcePostId: string | null,
): Promise<void> {
  const collectionId = await fetchUnsortedId(userId)
  const { error } = await supabase.from('saved_places').insert({
    user_id: userId,
    restaurant_id: restaurantId,
    collection_id: collectionId,
    source_post_id: sourcePostId,
  })
  if (error && error.code !== UNIQUE_VIOLATION) throw error
}

// Unsave: remove the place from all of my collections.
export async function unsavePlace(userId: string, restaurantId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_places')
    .delete()
    .eq('user_id', userId)
    .eq('restaurant_id', restaurantId)
  if (error) throw error
}
