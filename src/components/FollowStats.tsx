import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import type { FollowCounts } from '../lib/follows'

type Props = {
  username: string
  counts: FollowCounts | null // null while loading or if loading failed
}

// "12 followers · 8 following", each opening its list.
export default function FollowStats({ username, counts }: Props) {
  const t = strings.follow
  const items = [
    { to: `/u/${username}/followers`, n: counts?.followers, label: t.followersLabel },
    { to: `/u/${username}/following`, n: counts?.following, label: t.followingLabel },
  ]
  return (
    <div className="flex gap-5 text-sm">
      {items.map(({ to, n, label }) => (
        <Link key={to} to={to} className="hover:underline">
          <span className="font-semibold">{n ?? '–'}</span> <span className="text-muted">{label}</span>
        </Link>
      ))}
    </div>
  )
}
