import { useCallback, useEffect, useState } from 'react'
import { fetchSavedRestaurantIds } from '../lib/savedPlaces'

// Which places I have saved (in any collection). The bookmark icon is filled for these.
// State is per restaurant, so every post of the same place updates together.
// The save sheet calls setSaved after each change.
export function useSavedPlaces(userId: string | undefined) {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!userId) return
    fetchSavedRestaurantIds(userId)
      .then(setSavedIds)
      .catch(() => {
        // Leave everything unsaved; opening the sheet still shows the real state.
      })
  }, [userId])

  const setSaved = useCallback((restaurantId: string, saved: boolean) => {
    setSavedIds((s) => {
      if (s.has(restaurantId) === saved) return s
      const next = new Set(s)
      if (saved) next.add(restaurantId)
      else next.delete(restaurantId)
      return next
    })
  }, [])

  return { savedIds, setSaved }
}
