import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import UserRow from '../components/UserRow'
import { strings } from '../constants/strings'
import { fetchPostHeader } from '../lib/comments'
import type { FollowUser } from '../lib/follows'
import { fetchLikers } from '../lib/likes'

type Status = 'loading' | 'error' | 'notAvailable' | 'ready'

// People who liked a post. Each row opens that person's profile.
export default function LikesPage() {
  const { postId = '' } = useParams()
  const navigate = useNavigate()
  const t = strings.likes

  const [status, setStatus] = useState<Status>('loading')
  const [people, setPeople] = useState<FollowUser[]>([])

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      // RLS hides posts I cannot see, so check the post first.
      if (!(await fetchPostHeader(postId))) {
        setStatus('notAvailable')
        return
      }
      setPeople(await fetchLikers(postId))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [postId])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={strings.comments.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{t.title}</h1>
      </div>

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {status === 'notAvailable' && (
        <p className="py-10 text-center text-muted">{strings.comments.notAvailable}</p>
      )}

      {status === 'error' && (
        <div className="py-10 text-center">
          <p className="text-muted">{t.loadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-line px-4 py-2"
          >
            {strings.common.retry}
          </button>
        </div>
      )}

      {status === 'ready' && people.length === 0 && (
        <p className="py-10 text-center text-muted">{t.empty}</p>
      )}

      {status === 'ready' && people.length > 0 && (
        <ul className="divide-y divide-line">
          {people.map((p) => (
            <li key={p.id}>
              <UserRow user={p} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
