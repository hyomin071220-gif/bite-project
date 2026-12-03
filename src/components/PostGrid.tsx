import { Camera, ImageOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import type { FeedCursor } from '../lib/feed'
import { fetchGridPage, type GridPost } from '../lib/profile'

type Props = {
  userId: string
  emptyText: string
  archived?: boolean // show my archived posts instead
}

// 3-column photo grid of one user's posts (only those I can see). "Load more" at the end.
export default function PostGrid({ userId, emptyText, archived = false }: Props) {
  const t = strings.profile
  const [posts, setPosts] = useState<GridPost[]>([])
  const [cursor, setCursor] = useState<FeedCursor | null>(null)
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState(false)
  const busy = useRef(false)

  const loadFirst = useCallback(async () => {
    setStatus('loading')
    try {
      const page = await fetchGridPage(userId, null, archived)
      setPosts(page.posts)
      setCursor(page.nextCursor)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [userId, archived])

  useEffect(() => {
    void loadFirst()
  }, [loadFirst])

  async function loadMore() {
    if (!cursor || busy.current) return
    busy.current = true
    setLoadingMore(true)
    setMoreError(false)
    try {
      const page = await fetchGridPage(userId, cursor, archived)
      setPosts((list) => [...list, ...page.posts])
      setCursor(page.nextCursor)
    } catch {
      setMoreError(true)
    } finally {
      busy.current = false
      setLoadingMore(false)
    }
  }

  if (status === 'loading') return <p className="py-10 text-center text-muted">{strings.common.loading}</p>

  if (status === 'error') {
    return (
      <div className="py-10 text-center">
        <p className="text-muted">{t.postsLoadError}</p>
        <button
          type="button"
          onClick={() => void loadFirst()}
          className="mt-3 rounded-md border border-line px-4 py-2"
        >
          {strings.common.retry}
        </button>
      </div>
    )
  }

  if (posts.length === 0) {
    return (
      <div className="py-12 text-center">
        <Camera size={32} className="mx-auto text-muted" aria-hidden />
        <p className="mt-3 text-muted">{emptyText}</p>
      </div>
    )
  }

  return (
    <div>
      <ul className="grid grid-cols-3 gap-0.5">
        {posts.map((p) => (
          <li key={p.id}>
            <Link to={`/p/${p.id}`} aria-label={t.openPost} className="block aspect-square bg-line">
              {p.image_url ? (
                <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-muted">
                  <ImageOff size={20} aria-hidden />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      {cursor && (
        <div className="py-4 text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="rounded-md border border-line px-4 py-2 text-sm disabled:opacity-50"
          >
            {loadingMore ? strings.common.loading : t.loadMore}
          </button>
          {moreError && <p className="mt-2 text-sm text-muted">{t.postsLoadError}</p>}
        </div>
      )}
    </div>
  )
}
