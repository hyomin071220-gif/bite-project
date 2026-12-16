import {
  Archive,
  Bookmark,
  ImageOff,
  MapPin,
  MessageCircle,
  Heart,
  ReceiptText,
  Star,
  Users,
} from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useLike } from '../hooks/useLike'
import { deletePost, setPostArchived } from '../lib/editPost'
import { badgeEmoji, badgeLabel } from '../lib/badges'
import { aspectOf, photoFrameStyle, type PhotoAspect } from '../lib/photoAspect'
import { timeAgo } from '../lib/timeAgo'
import type { FeedPost } from '../lib/types'
import PostEditForm from './PostEditForm'
import PostOwnerMenu from './PostOwnerMenu'

const MAX_PHOTO_VH = 55 // photo is never taller than this share of the screen

type Props = {
  post: FeedPost
  saved: boolean // filled bookmark: the place is in at least one of my collections
  onBookmark: () => void // opens the save sheet
  onDeleted?: (postId: string) => void // after I delete my own post
  // After I archive / unarchive my post. Without it, an archived card hides itself (feed).
  onArchivedChange?: (postId: string, archived: boolean) => void
}

// Feed post: author row -> photo -> place row -> caption/rating -> actions.
export default function PostCard({
  post,
  saved,
  onBookmark,
  onDeleted,
  onArchivedChange,
}: Props) {
  const t = strings.feed
  const { author, restaurant } = post
  // Shape comes from the loaded photo itself (portrait until it has loaded).
  const [aspect, setAspect] = useState<PhotoAspect>('portrait')
  const like = useLike(post.id, post.liked_by_me, post.like_count)

  // Owner tools: edit caption / rating in place, delete the post.
  const { session } = useAuth()
  const isMine = session?.user.id === post.user_id
  const [details, setDetails] = useState({ caption: post.caption, rating: post.rating })
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const [archived, setArchived] = useState(post.archived)
  const [archiveError, setArchiveError] = useState(false)
  // Order tip stays hidden until the reader taps the receipt icon.
  const [tipOpen, setTipOpen] = useState(false)
  const tipId = useId()

  async function toggleArchive() {
    if (deleting) return
    const next = !archived
    setDeleting(true) // reuse: disables the menu while saving
    setArchiveError(false)
    try {
      await setPostArchived(post.id, next)
      setArchived(next)
      if (onArchivedChange) onArchivedChange(post.id, next)
      else if (next) setDeleted(true) // feed: archived posts leave the list
    } catch {
      setArchiveError(true)
    } finally {
      setDeleting(false)
    }
  }

  async function remove() {
    if (deleting || !window.confirm(strings.editPost.deleteConfirm)) return
    setDeleting(true)
    setDeleteError(false)
    try {
      await deletePost(post.id, post.image_path)
      setDeleted(true)
      onDeleted?.(post.id)
    } catch {
      setDeleteError(true)
      setDeleting(false)
    }
  }

  if (deleted) return null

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
          <span className="truncate font-bold text-fg">{author.username}</span>
        </Link>
        <span className="shrink-0 text-xs font-medium text-muted">· {timeAgo(post.created_at)}</span>
        {archived && (
          <span className="flex shrink-0 items-center gap-1 rounded-full border border-line px-2 text-xs text-muted">
            <Archive size={12} aria-hidden />
            {strings.editPost.archivedBadge}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {post.audience === 'followers' && (
            <Users size={14} strokeWidth={2.2} className="text-muted" aria-label={t.followersOnly} />
          )}
          {isMine && (
            <PostOwnerMenu
              busy={deleting}
              archived={archived}
              onToggleArchive={() => void toggleArchive()}
              onEdit={() => setEditing(true)}
              onDelete={() => void remove()}
            />
          )}
        </div>
      </div>
      {deleteError && (
        <p role="alert" className="mb-2 text-sm text-muted">
          {strings.editPost.deleteError}
        </p>
      )}
      {archiveError && (
        <p role="alert" className="mb-2 text-sm text-muted">
          {strings.editPost.archiveError}
        </p>
      )}

      {/* 2) Photo: 3:4 or 4:3, sized to fit the screen */}
      {post.image_url ? (
        <div style={photoFrameStyle(aspect, MAX_PHOTO_VH)} className="relative mx-auto w-full">
          <img
            src={post.image_url}
            alt={t.photoAlt(restaurant.name)}
            loading="lazy"
            onLoad={(e) =>
              setAspect(aspectOf(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight))
            }
            className="block h-full w-full rounded-2xl bg-line object-cover"
          />
          {/* Stamp badge: emoji only on a dark blur circle, readable on any photo in both themes */}
          {post.badge && (
            <span
              role="img"
              aria-label={badgeLabel(post.badge)}
              title={badgeLabel(post.badge)}
              className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[rgba(17,17,17,0.72)] text-base leading-none backdrop-blur-[8px]"
            >
              {badgeEmoji(post.badge)}
            </span>
          )}
        </div>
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
        <MapPin size={18} strokeWidth={2.2} className="shrink-0" aria-hidden />
        <p className="truncate text-lg font-bold text-fg">
          {restaurant.name}
          {restaurant.branch_name && (
            <span className="text-sm font-medium text-muted"> · {restaurant.branch_name}</span>
          )}
        </p>
      </div>

      {/* 4) Rating + caption */}
      {editing ? (
        <PostEditForm
          postId={post.id}
          initial={details}
          onSaved={(next) => {
            setDetails(next)
            setEditing(false)
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          {details.rating !== null && (
            <div className="mt-1 flex gap-0.5" aria-label={t.ratingLabel(details.rating)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={16}
                  strokeWidth={2.2}
                  className={n <= details.rating! ? 'fill-fg text-fg' : 'text-line'}
                  aria-hidden
                />
              ))}
            </div>
          )}
          {details.caption && (
            <p className="mt-1 whitespace-pre-line break-words">{details.caption}</p>
          )}
        </>
      )}

      {/* 5) Actions */}
      <div className="mt-3 flex items-center gap-4">
        <button
          type="button"
          onClick={() => void like.toggle()}
          aria-label={like.liked ? t.unlike : t.like}
          aria-pressed={like.liked}
        >
          <Heart size={24} strokeWidth={2.2} className={like.liked ? 'fill-fg' : ''} aria-hidden />
        </button>
        <Link to={`/p/${post.id}/comments`} aria-label={t.comment}>
          <MessageCircle size={24} strokeWidth={2.2} aria-hidden />
        </Link>
        {post.order_tip && (
          <button
            type="button"
            onClick={() => setTipOpen((open) => !open)}
            aria-label={tipOpen ? t.orderTipHide : t.orderTipShow}
            aria-expanded={tipOpen}
            aria-controls={tipId}
            className="flex items-center gap-1"
          >
            <ReceiptText size={24} strokeWidth={2.2} aria-hidden />
            <span
              className={`rounded-full border px-1.5 text-[10px] font-bold leading-4 tracking-wide ${
                tipOpen ? 'border-fg bg-fg text-bg' : 'border-fg text-fg'
              }`}
              aria-hidden
            >
              {t.orderTipBadge}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onBookmark}
          aria-label={saved ? t.bookmarkSaved : t.bookmark}
          aria-haspopup="dialog"
          className="ml-auto"
        >
          <Bookmark size={24} strokeWidth={2.2} className={saved ? 'fill-fg' : ''} aria-hidden />
        </button>
      </div>
      {/* 5b) Order tip: receipt-style box that slides open (grid rows 0fr -> 1fr) */}
      {post.order_tip && (
        <div
          id={tipId}
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
            tipOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
          inert={!tipOpen}
        >
          <div className="overflow-hidden">
            <div className="mt-3 rounded-xl border border-dashed border-muted bg-soft px-4 py-3 font-mono">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted">
                <ReceiptText size={14} strokeWidth={2.2} aria-hidden />
                {t.orderTipTitle}
              </p>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-fg">
                {post.order_tip}
              </p>
            </div>
          </div>
        </div>
      )}
      {/* 6) Like count + comment link */}
      {like.count > 0 && (
        <Link to={`/p/${post.id}/likes`} className="mt-2 block text-sm font-semibold">
          {t.likeCount(like.count)}
        </Link>
      )}
      {post.comment_count > 0 && (
        <Link to={`/p/${post.id}/comments`} className="mt-1 block text-xs font-medium text-muted">
          {t.viewComments(post.comment_count)}
        </Link>
      )}
      {like.failed && (
        <p role="alert" className="mt-2 text-sm text-muted">
          {t.likeError}
        </p>
      )}
    </article>
  )
}
