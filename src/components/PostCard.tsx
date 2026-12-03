import { Bookmark, ImageOff, MapPin, MessageCircle, Heart, Star, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useLike } from '../hooks/useLike'
import { aspectOf, photoFrameStyle, type PhotoAspect } from '../lib/photoAspect'
import { timeAgo } from '../lib/timeAgo'
import type { FeedPost } from '../lib/types'

const MAX_PHOTO_VH = 55 // photo is never taller than this share of the screen

type Props = {
  post: FeedPost
  saved: boolean
  saving: boolean
  saveFailed: boolean
  onToggleSave: () => void
}

// Feed post: author row -> photo -> place row -> caption/rating -> actions.
export default function PostCard({ post, saved, saving, saveFailed, onToggleSave }: Props) {
  const t = strings.feed
  const { author, restaurant } = post
  // Shape comes from the loaded photo itself (portrait until it has loaded).
  const [aspect, setAspect] = useState<PhotoAspect>('portrait')
  const like = useLike(post.id, post.liked_by_me, post.like_count)

  return (
    <article className="mx-auto max-w-md border-b border-line pb-5">
      {/* 1) Author */}
      <div className="flex items-center gap-2 py-3">
        <Link
          to={`/u/${author.username}`}
          aria-label={strings.follow.openProfile(author.username)}
          className="flex min-w-0 items-center gap-2"
        >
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
          <span className="truncate font-medium">{author.username}</span>
        </Link>
        <span className="text-sm text-muted">· {timeAgo(post.created_at)}</span>
        {post.audience === 'followers' && (
          <Users size={14} className="ml-auto text-muted" aria-label={t.followersOnly} />
        )}
      </div>

      {/* 2) Photo: 3:4 or 4:3, sized to fit the screen */}
      {post.image_url ? (
        <img
          src={post.image_url}
          alt={t.photoAlt(restaurant.name)}
          loading="lazy"
          onLoad={(e) =>
            setAspect(aspectOf(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight))
          }
          style={photoFrameStyle(aspect, MAX_PHOTO_VH)}
          className="mx-auto block w-full rounded-2xl bg-line object-cover"
        />
      ) : (
        <div
          style={photoFrameStyle('portrait', MAX_PHOTO_VH)}
          className="mx-auto flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-line text-sm text-muted"
        >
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

      {/* 5) Actions */}
      <div className="mt-3 flex items-center gap-4">
        <button
          type="button"
          onClick={() => void like.toggle()}
          aria-label={like.liked ? t.unlike : t.like}
          aria-pressed={like.liked}
        >
          <Heart size={24} className={like.liked ? 'fill-fg' : ''} aria-hidden />
        </button>
        <Link to={`/p/${post.id}/comments`} aria-label={t.comment}>
          <MessageCircle size={24} aria-hidden />
        </Link>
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
      {/* 6) Like count + comment link */}
      {like.count > 0 && (
        <Link to={`/p/${post.id}/likes`} className="mt-2 block text-sm font-semibold">
          {t.likeCount(like.count)}
        </Link>
      )}
      {post.comment_count > 0 && (
        <Link to={`/p/${post.id}/comments`} className="mt-1 block text-sm text-muted">
          {t.viewComments(post.comment_count)}
        </Link>
      )}
      {like.failed && (
        <p role="alert" className="mt-2 text-sm text-muted">
          {t.likeError}
        </p>
      )}
      {saveFailed && (
        <p role="alert" className="mt-2 text-sm text-muted">
          {t.saveError}
        </p>
      )}
    </article>
  )
}
