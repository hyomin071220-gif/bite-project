import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import UserAvatar from '../components/UserAvatar'
import { strings } from '../constants/strings'
import {
  fetchFollowList,
  fetchProfileByUsername,
  type FollowListKind,
  type FollowUser,
} from '../lib/follows'

type Status = 'loading' | 'error' | 'notFound' | 'ready'

// Followers or following list of one user. Each row opens that person's profile.
export default function FollowListPage({ kind }: { kind: FollowListKind }) {
  const { username = '' } = useParams()
  const navigate = useNavigate()
  const t = strings.follow

  const [status, setStatus] = useState<Status>('loading')
  const [people, setPeople] = useState<FollowUser[]>([])

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const user = await fetchProfileByUsername(username)
      if (!user) {
        setStatus('notFound')
        return
      }
      setPeople(await fetchFollowList(user.id, kind))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [username, kind])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={strings.search.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">
            {kind === 'followers' ? t.followersTitle : t.followingTitle}
          </h1>
          <p className="truncate text-sm text-muted">@{username}</p>
        </div>
      </div>

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {status === 'notFound' && <p className="py-10 text-center text-muted">{t.userNotFound}</p>}

      {status === 'error' && (
        <div className="py-10 text-center">
          <p className="text-muted">{t.listLoadError}</p>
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
        <p className="py-10 text-center text-muted">
          {kind === 'followers' ? t.followersEmpty : t.followingEmpty}
        </p>
      )}

      {status === 'ready' && people.length > 0 && (
        <ul className="divide-y divide-line">
          {people.map((p) => (
            <li key={p.id}>
              <Link to={`/u/${p.username}`} className="flex items-center gap-3 py-3">
                <UserAvatar username={p.username} url={p.avatar_url} size={44} />
                <div className="min-w-0">
                  <p className="font-medium">{p.username}</p>
                  {p.bio && <p className="truncate text-sm text-muted">{p.bio}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
