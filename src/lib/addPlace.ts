import { normalize } from './searchRestaurants'
import { supabase } from './supabaseClient'
import type { Restaurant } from './types'

export const DUPLICATE_RADIUS_M = 100

export type NewPlace = {
  name: string
  branch_name: string
  cuisine: string
  latitude: number
  longitude: number
}

// Distance between two points in meters (haversine formula).
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(bLat - aLat)
  const dLng = rad(bLng - aLng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Places within ~100 m whose name looks like the new name
// (one contains the other after normalizing, in English or local name).
export function findNearbyDuplicates(list: Restaurant[], place: NewPlace): Restaurant[] {
  const q = normalize(place.name)
  if (!q) return []
  return list.filter((r) => {
    const near =
      distanceMeters(place.latitude, place.longitude, r.latitude, r.longitude) <=
      DUPLICATE_RADIUS_M
    if (!near) return false
    return [r.name, r.name_local ?? ''].some((n) => {
      const v = normalize(n)
      return v !== '' && (v.includes(q) || q.includes(v))
    })
  })
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6
const orNull = (s: string) => (s.trim() === '' ? null : s.trim())

// Inserts a user-added place. RLS requires created_by = me and is_user_added = true.
export async function insertPlace(place: NewPlace, userId: string): Promise<Restaurant> {
  const { data, error } = await supabase
    .from('restaurants')
    .insert({
      name: place.name.trim(),
      branch_name: orNull(place.branch_name),
      cuisine: orNull(place.cuisine),
      latitude: round6(place.latitude),
      longitude: round6(place.longitude),
      created_by: userId,
      is_user_added: true,
    })
    .select('id, name, name_local, branch_name, address, neighborhood, latitude, longitude, cuisine')
    .single()
  if (error) throw error
  return { ...data, latitude: Number(data.latitude), longitude: Number(data.longitude) }
}
