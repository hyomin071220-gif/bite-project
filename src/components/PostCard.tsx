import { Bookmark, ImageOff, MapPin, MessageCircle, Heart, Star, Users } from 'lucide-react'
import { strings } from '../constants/strings'
import { timeAgo } from '../lib/timeAgo'
import type { FeedPost } from '../lib/types'

// Feed post: author row -> large photo -> place row -> caption/rating -> actions.
type Props = {
  post: FeedPost
  saved: boolean
  saving: boolean
  saveFailed: boolean
  onToggleSave: () => void
}

export default function PostCard({ post, saved, saving, saveFailed, onToggleSave }: Props) {
  const t = strings.feed
  const { author, restaurant } = post

  return (
    <article className="border-b border-line pb-5">
      {/* 1) Author */}
      <div className="flex items-center gap-2 py-3">
        {author.avatar_url ? (
          <img
            src={author.avatar_url}
            alt=""
            className="h-8 w-8 rounded-full object-cover"
            loading="lazy"
          />
        ) : (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-sm font-medium uppercase"
            aria-hidden
          >
            {author.username.charAt(0)}
          </span>
        )}
        <span className="font-medium">{author.username}</span>
        <span className="text-sm text-muted">· {timeAgo(post.created_at)}</span>
        {post.audience === 'followers' && (
          <Users size={14} className="ml-auto text-muted" aria-label={t.followersOnly} />
        )}
      </div>

      {/* 2) Large photo */}
      {post.image_url ? (
        <img
          src={post.image_url}
          alt={t.photoAlt(restaurant.name)}
          loading="lazy"
          className="aspect-[3/4] w-full rounded-2xl bg-line object-cover"
        />
      ) : (
        <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-line text-sm text-muted">
          <ImageOff size={28} aria-hidden />
          {t.photoUnavailable}
        </div>
      )}

      {/* 3) Place, directly under the photo */}
      <div className="mt-3 flex items-center gap-1.5">
        <MapPin size={18} className="shrink-0" aria-hidden />
        <p className="truncate text-lg font-semibold">
          {restaurant.name}
          {restaurant.branch_name && (
            <span className="font-normal text-muted"> · {restaurant.branch_name}</span>
          )}
        </p>
      </div>

      {/* 4) Rating + caption */}
      {post.rating !== null && (
        <div className="mt-1 flex gap-0.5" aria-label={t.ratingLabel(post.rating)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={16}
              className={n <= post.rating! ? 'fill-fg text-fg' : 'text-line'}
              aria-hidden
            />
          ))}
        </div>
      )}
      {post.caption && <p className="mt-1 whitespace-pre-line break-words">{post.caption}</p>}

      {/* 5) Actions (wired up in the next features) */}
      <div className="mt-3 flex items-center gap-4">
        <button type="button" disabled aria-label={t.like} className="disabled:opacity-40">
          <Heart size={24} aria-hidden />
        </button>
        <button type="button" disabled aria-label={t.comment} className="disabled:opacity-40">
          <MessageCircle size={24} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onToggleSave}
          disabled={saving}
          aria-label={saved ? t.unbookmark : t.bookmark}
          aria-pressed={saved}
          className="ml-auto disabled:opacity-60"
        >
          <Bookmark size={24} className={saved ? 'fill-fg' : ''} aria-hidden />
        </button>
      </div>
      {saveFailed && (
        <p role="alert" className="mt-2 text-sm text-muted">
          {t.saveError}
        </p>
      )}
    </article>
  )
}
