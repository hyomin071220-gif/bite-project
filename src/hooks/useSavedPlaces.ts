import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchSavedRestaurantIds, savePlace, unsavePlace } from '../lib/savedPlaces'

// Which places I have saved, plus a toggle with optimistic update.
// State is per restaurant, so every post of the same place updates together.
export function useSavedPlaces(userId: string | undefined) {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const [failedId, setFailedId] = useState<string | null>(null)
  const pending = useRef(new Set<string>()) // blocks double taps immediately

  useEffect(() => {
    if (!userId) return
    fetchSavedRestaurantIds(userId)
      .then(setSavedIds)
      .catch(() => {
        // Leave everything unsaved; a tap will still work or show an error.
      })
  }, [userId])

  const setIn = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }

  const toggleSave = useCallback(
    async (restaurantId: string, sourcePostId: string) => {
      if (!userId || pending.current.has(restaurantId)) return
      const wasSaved = savedIds.has(restaurantId)

      pending.current.add(restaurantId)
      setPendingIds((s) => setIn(s, restaurantId, true))
      setFailedId(null)
      setSavedIds((s) => setIn(s, restaurantId, !wasSaved)) // optimistic

      try {
        if (wasSaved) await unsavePlace(userId, restaurantId)
        else await savePlace(userId, restaurantId, sourcePostId)
      } catch {
        setSavedIds((s) => setIn(s, restaurantId, wasSaved)) // roll back
        setFailedId(restaurantId)
      } finally {
        pending.current.delete(restaurantId)
        setPendingIds((s) => setIn(s, restaurantId, false))
      }
    },
    [userId, savedIds],
  )

  return { savedIds, pendingIds, failedId, toggleSave }
}
