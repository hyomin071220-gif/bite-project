import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addVisit, fetchMyPlaces, undoLastVisit, type MyPlacesData } from '../lib/myPlaces'
import type { MapPlace } from '../lib/types'
import { useRestaurants } from './useRestaurants'

const VISIT_COOLDOWN_MS = 800 // "Mark as visited" stays disabled this long after a tap

// My saved + visited places for the map, with visit actions.
export function useMyPlaces(userId: string | undefined) {
  const { restaurants, loading: placesLoading, error: placesError, retry } = useRestaurants()
  const [data, setData] = useState<MyPlacesData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null) // place with a visit action running
  const [actionError, setActionError] = useState(false)
  const busy = useRef(false)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(false)
    try {
      setData(await fetchMyPlaces(userId))
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  // Places on the map: saved, or visited at least once (stays even if unsaved).
  const places = useMemo<MapPlace[]>(() => {
    if (!data) return []
    const list: MapPlace[] = []
    for (const r of restaurants) {
      const visitCount = data.visits.get(r.id) ?? 0
      const collections = data.saved.get(r.id)
      if (!collections && visitCount === 0) continue
      list.push({
        restaurant: r,
        status: visitCount > 0 ? 'visited' : 'want',
        visitCount,
        collections: collections ?? [],
      })
    }
    return list
  }, [data, restaurants])

  const changeVisits = (restaurantId: string, delta: number) =>
    setData((d) => {
      if (!d) return d
      const visits = new Map(d.visits)
      const next = Math.max(0, (visits.get(restaurantId) ?? 0) + delta)
      if (next === 0) visits.delete(restaurantId)
      else visits.set(restaurantId, next)
      return { ...d, visits }
    })

  // Runs one visit action at a time; keeps the buttons disabled briefly afterwards.
  const runAction = useCallback(
    async (restaurantId: string, action: () => Promise<void>, delta: number) => {
      if (!userId || busy.current) return
      busy.current = true
      setBusyId(restaurantId)
      setActionError(false)
      try {
        await action()
        changeVisits(restaurantId, delta)
        await new Promise((resolve) => setTimeout(resolve, VISIT_COOLDOWN_MS))
      } catch {
        setActionError(true)
      } finally {
        busy.current = false
        setBusyId(null)
      }
    },
    [userId],
  )

  const markVisited = useCallback(
    (restaurantId: string) =>
      runAction(restaurantId, () => addVisit(userId!, restaurantId), +1),
    [runAction, userId],
  )

  const undoVisit = useCallback(
    (restaurantId: string) =>
      runAction(restaurantId, () => undoLastVisit(userId!, restaurantId), -1),
    [runAction, userId],
  )

  const reload = useCallback(() => {
    if (placesError) retry()
    void load()
  }, [placesError, retry, load])

  return {
    places,
    loading: loading || placesLoading,
    error: error || placesError,
    reload,
    busyId,
    actionError,
    clearActionError: () => setActionError(false),
    markVisited,
    undoVisit,
  }
}
