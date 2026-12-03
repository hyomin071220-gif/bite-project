import { Link } from 'react-router-dom'
import type { FollowUser } from '../lib/follows'
import UserAvatar from './UserAvatar'

// One person in a list (search results, followers, following). Opens their profile.
export default function UserRow({ user }: { user: FollowUser }) {
  return (
    <Link to={`/u/${user.username}`} className="flex items-center gap-3 py-3">
      <UserAvatar username={user.username} url={user.avatar_url} size={44} />
      <div className="min-w-0">
        <p className="font-medium">{user.username}</p>
        {user.bio && <p className="truncate text-sm text-muted">{user.bio}</p>}
      </div>
    </Link>
  )
}
