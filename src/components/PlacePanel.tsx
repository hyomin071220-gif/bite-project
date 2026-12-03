import { Check, ImageOff, MapPin, RotateCcw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { strings } from '../constants/strings'
import { fetchPlacePosts } from '../lib/myPlaces'
import type { MapPlace, PlacePost } from '../lib/types'

type Props = {
  place: MapPlace
  busy: boolean // a visit action is running for this place
  actionError: boolean
  onMarkVisited: () => void
  onUndoVisit: () => void
  onClose: () => void
}

type PostsState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; posts: PlacePost[] }

// Bottom sheet over the map: place info, visit actions, posts I can see here.
export default function PlacePanel({
  place,
  busy,
  actionError,
  onMarkVisited,
  onUndoVisit,
  onClose,
}: Props) {
  const t = strings.map
  const { restaurant } = place
  const [posts, setPosts] = useState<PostsState>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Starts as 'loading' (the panel is re-created per place; retry sets it again).
    let active = true
    fetchPlacePosts(restaurant.id)
      .then((list) => active && setPosts({ kind: 'ready', posts: list }))
      .catch(() => active && setPosts({ kind: 'error' }))
    return () => {
      active = false
    }
  }, [restaurant.id, attempt])

  return (
    <div
      role="dialog"
      aria-label={restaurant.name}
      className="absolute inset-x-2 bottom-2 z-[1000] max-h-[60%] overflow-y-auto rounded-2xl border border-line bg-bg p-4 shadow-lg"
    >
      {/* Name + close */}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold leading-tight">
            {restaurant.name}
            {restaurant.branch_name && (
              <span className="font-normal text-muted"> · {restaurant.branch_name}</span>
            )}
          </p>
          {restaurant.address && (
            <p className="mt-1 flex items-start gap-1 text-sm text-muted">
              <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden />
              {restaurant.address}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label={t.closePanel} className="p-1">
          <X size={20} aria-hidden />
        </button>
      </div>

      {/* Status + count + collections */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <span
            className={`h-3 w-3 rounded-full ${place.status === 'visited' ? 'bg-visited' : 'bg-want'}`}
            aria-hidden
          />
          {place.status === 'visited' ? t.statusVisited : t.statusWant}
        </span>
        <span aria-live="polite">{t.visitCount(place.visitCount)}</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {place.collections.length > 0 ? t.savedIn(place.collections.join(', ')) : t.notSaved}
      </p>

      {/* Visit actions */}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onMarkVisited}
          disabled={busy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-fg py-2.5 font-medium text-bg transition active:scale-95 disabled:opacity-40"
        >
          <Check size={18} aria-hidden />
          {t.markVisited}
        </button>
        <button
          type="button"
          onClick={onUndoVisit}
          disabled={busy || place.visitCount === 0}
          className="flex items-center justify-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-sm disabled:opacity-40"
        >
          <RotateCcw size={16} aria-hidden />
          {t.undoVisit}
        </button>
      </div>
      {actionError && (
        <p role="alert" className="mt-2 text-sm text-muted">
          {t.actionError}
        </p>
      )}

      {/* Posts I can see at this place */}
      <p className="mt-5 text-sm font-medium">{t.postsTitle}</p>
      {posts.kind === 'loading' && (
        <p className="mt-2 text-sm text-muted">{strings.common.loading}</p>
      )}
      {posts.kind === 'error' && (
        <div className="mt-2 text-sm text-muted">
          {t.postsError}{' '}
          <button
            type="button"
            onClick={() => {
              setPosts({ kind: 'loading' })
              setAttempt((n) => n + 1)
            }}
            className="text-fg underline"
          >
            {strings.common.retry}
          </button>
        </div>
      )}
      {posts.kind === 'ready' && posts.posts.length === 0 && (
        <p className="mt-2 text-sm text-muted">{t.postsEmpty}</p>
      )}
      {posts.kind === 'ready' && posts.posts.length > 0 && (
        <div className="mt-2 grid grid-cols-3 gap-1">
          {posts.posts.map((post) =>
            post.image_url ? (
              <img
                key={post.id}
                src={post.image_url}
                alt={t.postAlt(post.username)}
                loading="lazy"
                className="aspect-square w-full rounded-md bg-line object-cover"
              />
            ) : (
              <div
                key={post.id}
                className="flex aspect-square w-full items-center justify-center rounded-md border border-line text-muted"
              >
                <ImageOff size={18} aria-label={strings.feed.photoUnavailable} />
              </div>
            ),
          )}
        </div>
      )}
    </div>
  )
}
