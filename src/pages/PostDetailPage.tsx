import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PostCard from '../components/PostCard'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useSaveSheet } from '../hooks/useSaveSheet'
import { fetchPostById } from '../lib/feed'
import type { FeedPost } from '../lib/types'

type Status = 'loading' | 'error' | 'notAvailable' | 'ready'

// One post as a full card (opened from a profile grid).
export default function PostDetailPage() {
  const { postId = '' } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const myId = session?.user.id
  const { savedIds, openSaveSheet, overlay } = useSaveSheet()

  const [status, setStatus] = useState<Status>('loading')
  const [post, setPost] = useState<FeedPost | null>(null)

  const load = useCallback(async () => {
    if (!myId) return
    setStatus('loading')
    try {
      const found = await fetchPostById(myId, postId)
      setPost(found)
      setStatus(found ? 'ready' : 'notAvailable')
    } catch {
      setStatus('error')
    }
  }, [myId, postId])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={strings.comments.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{strings.profile.postTitle}</h1>
      </div>

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {status === 'notAvailable' && (
        <p className="py-10 text-center text-muted">{strings.comments.notAvailable}</p>
      )}

      {status === 'error' && (
        <div className="py-10 text-center">
          <p className="text-muted">{strings.profile.postLoadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-line px-4 py-2"
          >
            {strings.common.retry}
          </button>
        </div>
      )}

      {status === 'ready' && post && (
        <PostCard
          post={post}
          saved={savedIds.has(post.restaurant.id)}
          onBookmark={() => openSaveSheet(post)}
          onDeleted={() => navigate(-1)}
          onArchivedChange={() => {}} // stay here; the card shows the Archived badge
        />
      )}

      {overlay}
    </section>
  )
}
