import { useCallback, useState } from 'react'
import {
  DEFAULT_MARKER_COLORS,
  loadMarkerColors,
  saveMarkerColors,
  type MarkerColors,
} from '../lib/markerColors'
import type { PlaceStatus } from '../lib/types'

// The user's marker colors, remembered in this browser.
export function useMarkerColors() {
  const [colors, setColors] = useState<MarkerColors>(loadMarkerColors)

  const setColor = useCallback((status: PlaceStatus, color: string) => {
    setColors((prev) => {
      const next = { ...prev, [status]: color }
      saveMarkerColors(next)
      return next
    })
  }, [])

  const reset = useCallback(() => {
    saveMarkerColors(DEFAULT_MARKER_COLORS)
    setColors(DEFAULT_MARKER_COLORS)
  }, [])

  return { colors, setColor, reset }
}
