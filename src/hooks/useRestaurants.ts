import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { Restaurant } from '../lib/types'

// Loaded once per app session and shared by every component that needs it.
let cache: Restaurant[] | null = null
let pending: Promise<Restaurant[]> | null = null
const listeners = new Set<(list: Restaurant[]) => void>()

// Adds a newly created place to the shared list, so every open search sees it.
export function addRestaurantToCache(place: Restaurant) {
  if (!cache) return // not loaded yet: the next load will include it
  if (cache.some((r) => r.id === place.id)) return
  cache = [...cache, place].sort((a, b) => a.name.localeCompare(b.name))
  listeners.forEach((fn) => fn(cache!))
}

async function fetchAll(): Promise<Restaurant[]> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('id, name, name_local, branch_name, address, neighborhood, latitude, longitude, cuisine')
    .order('name')
  if (error) throw error
  // NUMERIC columns arrive as strings or numbers; make them numbers.
  return (data ?? []).map((r) => ({
    ...r,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
  }))
}

function loadOnce(): Promise<Restaurant[]> {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = fetchAll()
      .then((list) => {
        cache = list
        return list
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function useRestaurants() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>(cache ?? [])
  const [loading, setLoading] = useState(cache === null)
  const [error, setError] = useState(false)

  useEffect(() => {
    listeners.add(setRestaurants)
    return () => {
      listeners.delete(setRestaurants)
    }
  }, [])

  useEffect(() => {
    if (cache) return
    let active = true
    loadOnce()
      .then((list) => active && setRestaurants(list))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const retry = useCallback(() => {
    setLoading(true)
    setError(false)
    loadOnce()
      .then(setRestaurants)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  return { restaurants, loading, error, retry }
}
