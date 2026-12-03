import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchFeedPage, type FeedCursor } from '../lib/feed'
import type { FeedPost } from '../lib/types'

// Feed state: first page on mount, then loadMore() appends the next 10.
export function useFeed(userId: string | undefined) {
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [cursor, setCursor] = useState<FeedCursor | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(true) // first page
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false) // first page failed
  const [moreError, setMoreError] = useState(false) // a later page failed
  const busy = useRef(false) // blocks overlapping requests

  const loadFirst = useCallback(async () => {
    if (!userId || busy.current) return
    busy.current = true
    setLoading(true)
    setError(false)
    try {
      const page = await fetchFeedPage(userId, null)
      setPosts(page.posts)
      setCursor(page.nextCursor)
      setHasMore(page.nextCursor !== null)
    } catch {
      setError(true)
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [userId])

  const loadMore = useCallback(async () => {
    if (!userId || !cursor || busy.current) return
    busy.current = true
    setLoadingMore(true)
    setMoreError(false)
    try {
      const page = await fetchFeedPage(userId, cursor)
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id))
        return [...prev, ...page.posts.filter((p) => !seen.has(p.id))]
      })
      setCursor(page.nextCursor)
      setHasMore(page.nextCursor !== null)
    } catch {
      setMoreError(true)
    } finally {
      busy.current = false
      setLoadingMore(false)
    }
  }, [userId, cursor])

  useEffect(() => {
    void loadFirst()
  }, [loadFirst])

  return { posts, hasMore, loading, loadingMore, error, moreError, loadMore, refresh: loadFirst }
}
