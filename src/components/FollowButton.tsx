import { strings } from '../constants/strings'

type Props = {
  following: boolean
  busy: boolean
  onToggle: () => void
}

// Filled "Follow" button, or outlined "Following" once followed.
export default function FollowButton({ following, busy, onToggle }: Props) {
  const t = strings.follow
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={following}
      className={`min-w-28 rounded-md px-4 py-1.5 text-sm font-medium disabled:opacity-60 ${
        following ? 'border border-line' : 'bg-fg text-bg'
      }`}
    >
      {following ? t.following : t.follow}
    </button>
  )
}
