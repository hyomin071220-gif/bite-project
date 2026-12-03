import { useCallback, useEffect, useRef, useState } from 'react'
import SaveSheet from '../components/SaveSheet'
import Toast from '../components/Toast'
import type { FeedPost } from '../lib/types'
import { useAuth } from './useAuth'
import { useSavedPlaces } from './useSavedPlaces'

const TOAST_MS = 2000

// The post whose bookmark was tapped (the save sheet is open for its place).
type SheetTarget = { restaurant: { id: string; name: string }; postId: string; wasSaved: boolean }

// Bookmark state + save sheet + toast, for any page that shows post cards.
// Render `overlay` once at the end of the page.
export function useSaveSheet() {
  const { session } = useAuth()
  const { savedIds, setSaved } = useSavedPlaces(session?.user.id)

  // Bookmark tap: fill the icon right away (first tap saves to Unsorted) and open the sheet.
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  function openSaveSheet(post: FeedPost) {
    const wasSaved = savedIds.has(post.restaurant.id)
    if (!wasSaved) setSaved(post.restaurant.id, true)
    setSheet({ restaurant: post.restaurant, postId: post.id, wasSaved })
  }
  const closeSheet = useCallback(() => setSheet(null), [])
  const sheetRestaurantId = sheet?.restaurant.id
  const onSavedChange = useCallback(
    (saved: boolean) => {
      if (sheetRestaurantId) setSaved(sheetRestaurantId, saved)
    },
    [sheetRestaurantId, setSaved],
  )

  // Toast: one short message at a time.
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const showToast = useCallback((message: string) => {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const overlay = (
    <>
      {sheet && session && (
        <SaveSheet
          key={sheet.postId}
          userId={session.user.id}
          restaurant={sheet.restaurant}
          sourcePostId={sheet.postId}
          wasSaved={sheet.wasSaved}
          onSavedChange={onSavedChange}
          onToast={showToast}
          onClose={closeSheet}
        />
      )}
      <Toast message={toast} />
    </>
  )

  return { savedIds, openSaveSheet, overlay }
}
