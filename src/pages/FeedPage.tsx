import { Search, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PostCard from '../components/PostCard'
import SaveSheet from '../components/SaveSheet'
import Toast from '../components/Toast'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useFeed } from '../hooks/useFeed'
import { useSavedPlaces } from '../hooks/useSavedPlaces'
import type { FeedPost } from '../lib/types'

const TOAST_MS = 2000

// The post whose bookmark was tapped (the save sheet is open for its place).
type SheetTarget = { restaurant: { id: string; name: string }; postId: string; wasSaved: boolean }

export default function FeedPage() {
  const { session } = useAuth()
  const t = strings.feed
  const { posts, hasMore, loading, loadingMore, error, moreError, loadMore, refresh } = useFeed(
    session?.user.id,
  )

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

  // Load the next 10 when the bottom marker scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || moreError) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore()
      },
      { rootMargin: '400px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, moreError, loadMore, posts.length])

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{strings.pages.feedTitle}</h1>
        <Link to="/search" aria-label={strings.search.title} className="p-1">
          <Search size={22} />
        </Link>
      </div>

      {loading && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {!loading && error && (
        <div className="py-10 text-center">
          <p className="text-muted">{t.loadError}</p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-3 rounded-md border border-line px-4 py-2"
          >
            {strings.common.retry}
          </button>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="py-12 text-center">
          <UserPlus size={32} className="mx-auto text-muted" aria-hidden />
          <p className="mt-3 font-medium">{t.emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{t.emptyBody}</p>
          <Link
            to="/search?tab=people"
            className="mt-5 inline-block rounded-full bg-fg px-5 py-2.5 font-medium text-bg"
          >
            {t.findPeople}
          </Link>
        </div>
      )}

      {!loading && !error && posts.length > 0 && (
        <>
          <div>
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                saved={savedIds.has(post.restaurant.id)}
                onBookmark={() => openSaveSheet(post)}
              />
            ))}
          </div>

          <div ref={sentinel} className="py-6 text-center text-sm text-muted">
            {loadingMore && strings.common.loading}
            {moreError && (
              <>
                <p>{t.loadMoreError}</p>
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  className="mt-2 rounded-md border border-line px-3 py-1 text-fg"
                >
                  {strings.common.retry}
                </button>
              </>
            )}
            {!hasMore && t.end}
          </div>
        </>
      )}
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
    </section>
  )
}
