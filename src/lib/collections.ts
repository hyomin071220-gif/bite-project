import { supabase } from './supabaseClient'

// Postgres error code for a unique-constraint violation.
const UNIQUE_VIOLATION = '23505'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const COLLECTION_NAME_MAX = 50 // same limit as the DB check

export type Collection = {
  id: string
  owner_id: string
  name: string
  is_system: boolean // "Unsorted": cannot be renamed or deleted
  placeCount: number
}

// One saved place inside a collection (one saved_places row).
export type SavedPlaceItem = {
  id: string // saved_places.id
  saved_at: string
  restaurant: { id: string; name: string; branch_name: string | null; neighborhood: string | null }
}

// Thrown when the name is already used by another of my collections.
export class NameTakenError extends Error {}

type CollectionRow = Omit<Collection, 'placeCount'> & { places: { count: number }[] }

const COLUMNS = 'id, owner_id, name, is_system, places:saved_places(count)'

function toCollection(r: CollectionRow): Collection {
  const { places, ...rest } = r
  return { ...rest, placeCount: places[0]?.count ?? 0 }
}

// My collections: "Unsorted" first, then oldest to newest.
export async function fetchMyCollections(userId: string): Promise<Collection[]> {
  const { data, error } = await supabase
    .from('collections')
    .select(COLUMNS)
    .eq('owner_id', userId)
    .order('is_system', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) throw error
  return ((data ?? []) as unknown as CollectionRow[]).map(toCollection)
}

// One collection, or null if it does not exist or I may not see it (RLS).
export async function fetchCollection(collectionId: string): Promise<Collection | null> {
  if (!UUID.test(collectionId)) return null
  const { data, error } = await supabase
    .from('collections')
    .select(COLUMNS)
    .eq('id', collectionId)
    .maybeSingle()
  if (error) throw error
  return data ? toCollection(data as unknown as CollectionRow) : null
}

export async function createCollection(userId: string, name: string): Promise<Collection> {
  const { data, error } = await supabase
    .from('collections')
    .insert({ owner_id: userId, name: name.trim() })
    .select(COLUMNS)
    .single()
  if (error?.code === UNIQUE_VIOLATION) throw new NameTakenError()
  if (error) throw error
  return toCollection(data as unknown as CollectionRow)
}

// Rename a custom collection. RLS blocks renaming "Unsorted" or someone else's.
export async function renameCollection(collectionId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('collections')
    .update({ name: name.trim() })
    .eq('id', collectionId)
  if (error?.code === UNIQUE_VIOLATION) throw new NameTakenError()
  if (error) throw error
}

// Delete a custom collection. A DB trigger moves its places to "Unsorted" first.
export async function deleteCollection(collectionId: string): Promise<void> {
  const { error } = await supabase.from('collections').delete().eq('id', collectionId)
  if (error) throw error
}

type SavedRow = Omit<SavedPlaceItem, 'restaurant'> & { restaurant: SavedPlaceItem['restaurant'] | null }

// Places in one collection, newest saved first.
export async function fetchCollectionPlaces(collectionId: string): Promise<SavedPlaceItem[]> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('id, saved_at, restaurant:restaurants(id, name, branch_name, neighborhood)')
    .eq('collection_id', collectionId)
    .order('saved_at', { ascending: false })
  if (error) throw error
  return ((data ?? []) as unknown as SavedRow[]).filter(
    (r): r is SavedPlaceItem => r.restaurant !== null,
  )
}

// Move one saved place to another of my collections.
// If the place is already in the target, just remove it from here.
export async function moveSavedPlace(savedId: string, targetCollectionId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_places')
    .update({ collection_id: targetCollectionId })
    .eq('id', savedId)
  if (error?.code === UNIQUE_VIOLATION) {
    await removeSavedPlace(savedId)
    return
  }
  if (error) throw error
}

// Remove a place from this collection (one saved_places row).
export async function removeSavedPlace(savedId: string): Promise<void> {
  const { error } = await supabase.from('saved_places').delete().eq('id', savedId)
  if (error) throw error
}
