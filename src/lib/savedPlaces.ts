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

// Ids of my collections that hold this place.
export async function fetchPlaceCollectionIds(
  userId: string,
  restaurantId: string,
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('collection_id')
    .eq('user_id', userId)
    .eq('restaurant_id', restaurantId)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.collection_id as string))
}

// Put a place into one of my collections. Adding twice is treated as success.
export async function addPlaceToCollection(
  userId: string,
  restaurantId: string,
  collectionId: string,
  sourcePostId: string | null,
): Promise<void> {
  const { error } = await supabase.from('saved_places').insert({
    user_id: userId,
    restaurant_id: restaurantId,
    collection_id: collectionId,
    source_post_id: sourcePostId,
  })
  if (error && error.code !== UNIQUE_VIOLATION) throw error
}

// Take a place out of one of my collections (other collections keep it).
export async function removePlaceFromCollection(
  userId: string,
  restaurantId: string,
  collectionId: string,
): Promise<void> {
  const { error } = await supabase
    .from('saved_places')
    .delete()
    .eq('user_id', userId)
    .eq('restaurant_id', restaurantId)
    .eq('collection_id', collectionId)
  if (error) throw error
}
