import { Search, UserPlus } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import PostCard from '../components/PostCard'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useFeed } from '../hooks/useFeed'
import { useSavedPlaces } from '../hooks/useSavedPlaces'

export default function FeedPage() {
  const { session } = useAuth()
  const t = strings.feed
  const { posts, hasMore, loading, loadingMore, error, moreError, loadMore, refresh } = useFeed(
    session?.user.id,
  )

  const { savedIds, pendingIds, failedId, toggleSave } = useSavedPlaces(session?.user.id)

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
                saving={pendingIds.has(post.restaurant.id)}
                saveFailed={failedId === post.restaurant.id}
                onToggleSave={() => void toggleSave(post.restaurant.id, post.id)}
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
    </section>
  )
}
