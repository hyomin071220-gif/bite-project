import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import type { FollowCounts } from '../lib/follows'

type Props = {
  username: string
  counts: FollowCounts | null // null while loading or if loading failed
  posts?: number | null // shown first when given; null while loading
}

// "3 posts · 12 followers · 8 following". Followers / following open their lists.
export default function FollowStats({ username, counts, posts }: Props) {
  const t = strings.follow
  const items = [
    { to: `/u/${username}/followers`, n: counts?.followers, label: t.followersLabel },
    { to: `/u/${username}/following`, n: counts?.following, label: t.followingLabel },
  ]
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {posts !== undefined && (
        <span>
          <span className="font-semibold">{posts ?? '–'}</span>{' '}
          <span className="text-muted">{strings.profile.postsLabel}</span>
        </span>
      )}
      {items.map(({ to, n, label }) => (
        <Link key={to} to={to} className="hover:underline">
          <span className="font-semibold">{n ?? '–'}</span> <span className="text-muted">{label}</span>
        </Link>
      ))}
    </div>
  )
}
