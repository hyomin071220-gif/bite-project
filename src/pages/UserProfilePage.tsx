import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import FollowButton from '../components/FollowButton'
import FollowStats from '../components/FollowStats'
import PostGrid from '../components/PostGrid'
import UserAvatar from '../components/UserAvatar'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import {
  avatarUrl,
  fetchFollowCounts,
  fetchIsFollowing,
  fetchProfileByUsername,
  follow,
  unfollow,
  type FollowCounts,
} from '../lib/follows'
import { fetchPostCount } from '../lib/profile'
import type { Profile } from '../lib/types'

type Status = 'loading' | 'error' | 'notFound' | 'ready'

// Another user's profile: avatar, username, bio, counts, Follow / Following.
export default function UserProfilePage() {
  const { username = '' } = useParams()
  const navigate = useNavigate()
  const { session, profile: me } = useAuth()
  const myId = session?.user.id
  const t = strings.follow

  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<Profile | null>(null)
  const [counts, setCounts] = useState<FollowCounts | null>(null)
  const [postCount, setPostCount] = useState<number | null>(null)
  const [gridVersion, setGridVersion] = useState(0) // bump to reload the grid
  const [isFollowing, setIsFollowing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState(false)
  const pending = useRef(false) // blocks double taps immediately

  const load = useCallback(async () => {
    if (!myId) return
    setStatus('loading')
    try {
      const found = await fetchProfileByUsername(username)
      if (!found) {
        setStatus('notFound')
        return
      }
      const [c, f, n] = await Promise.all([
        fetchFollowCounts(found.id),
        fetchIsFollowing(myId, found.id),
        fetchPostCount(found.id),
      ])
      setUser(found)
      setCounts(c)
      setPostCount(n)
      setIsFollowing(f)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [username, myId])

  useEffect(() => {
    void load()
  }, [load])

  async function toggleFollow() {
    if (!myId || !user || pending.current) return
    const was = isFollowing
    pending.current = true
    setBusy(true)
    setActionError(false)
    // Optimistic update: flip the button and the follower count right away.
    setIsFollowing(!was)
    setCounts((c) => c && { ...c, followers: c.followers + (was ? -1 : 1) })
    try {
      if (was) await unfollow(myId, user.id)
      else await follow(myId, user.id)
      // Followers-only posts appear or disappear: reload grid and count.
      setGridVersion((v) => v + 1)
      fetchPostCount(user.id)
        .then(setPostCount)
        .catch(() => setPostCount(null))
    } catch {
      setIsFollowing(was) // roll back
      setCounts((c) => c && { ...c, followers: c.followers + (was ? 1 : -1) })
      setActionError(true)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  // My own username opens my own profile (no Follow button for myself).
  if (me && username === me.username) return <Navigate to="/profile" replace />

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
        <h1 className="truncate text-xl font-semibold">@{username}</h1>
      </div>

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {status === 'notFound' && <p className="py-10 text-center text-muted">{t.userNotFound}</p>}

      {status === 'error' && (
        <div className="py-10 text-center">
          <p className="text-muted">{t.profileLoadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-line px-4 py-2"
          >
            {strings.common.retry}
          </button>
        </div>
      )}

      {status === 'ready' && user && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <UserAvatar username={user.username} url={avatarUrl(user.avatar_path)} size={72} />
            <div className="min-w-0 flex-1 space-y-3">
              <FollowStats username={user.username} counts={counts} posts={postCount} />
              <FollowButton following={isFollowing} busy={busy} onToggle={() => void toggleFollow()} />
            </div>
          </div>
          {actionError && (
            <p role="alert" className="text-sm text-muted">
              {t.actionError}
            </p>
          )}
          <p className={user.bio ? 'whitespace-pre-line break-words' : 'text-muted'}>
            {user.bio ?? strings.profile.noBio}
          </p>

          <div>
            <h2 className="border-b-2 border-fg py-2 text-center text-sm font-semibold">
              {strings.profile.tabPosts}
            </h2>
            {/* Remounts after follow / unfollow (gridVersion) to show the right posts. */}
            <div className="mt-0.5">
              <PostGrid
                key={gridVersion}
                userId={user.id}
                emptyText={strings.profile.userPostsEmpty}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
