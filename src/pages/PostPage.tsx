import { Check, ImagePlus, MapPin, Star } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import RestaurantSearch from '../components/RestaurantSearch'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { MAX_CAPTION_LENGTH, publishPost, type PublishStep } from '../lib/createPost'
import { checkImageFile, compressImage } from '../lib/imageCompression'
import type { Audience, Restaurant } from '../lib/types'

type Status = 'idle' | 'compressing' | PublishStep | 'done'

function isNetworkError(error: unknown): boolean {
  const m =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : ''
  return m.includes('failed to fetch') || m.includes('network')
}

// Single-screen post creation: photo -> place -> caption/rating -> audience -> publish.
export default function PostPage() {
  const { session } = useAuth()
  const t = strings.post
  const fileInput = useRef<HTMLInputElement>(null)

  const [image, setImage] = useState<Blob | null>(null) // compressed JPEG
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [place, setPlace] = useState<Restaurant | null>(null)
  const [caption, setCaption] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [audience, setAudience] = useState<Audience>('public')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [publishFailed, setPublishFailed] = useState(false) // shows "Retry"

  // Free the preview's memory when it changes or the page closes.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const busy = status === 'compressing' || status === 'uploading' || status === 'saving'
  const canPublish = Boolean(image && place && session) && !busy

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again
    if (!file) return
    setError(null)

    const check = checkImageFile(file)
    if (check !== 'ok') {
      setError(t.errors[check])
      return
    }

    setStatus('compressing')
    try {
      const blob = await compressImage(file)
      setImage(blob)
      setPreviewUrl(URL.createObjectURL(blob))
    } catch {
      setError(t.errors.compressFailed)
    }
    setStatus('idle')
  }

  async function handlePublish() {
    if (!image || !place || !session || busy) return
    setError(null)
    let failedStep: PublishStep = 'uploading'
    try {
      await publishPost(
        {
          userId: session.user.id,
          restaurantId: place.id,
          image,
          caption,
          rating,
          audience,
        },
        (step) => {
          failedStep = step
          setStatus(step)
        },
      )
      setStatus('done')
      setPublishFailed(false)
    } catch (err) {
      setStatus('idle')
      setPublishFailed(true)
      if (isNetworkError(err)) setError(t.errors.unreachable)
      else setError(failedStep === 'uploading' ? t.errors.uploadFailed : t.errors.saveFailed)
    }
  }

  function reset() {
    setImage(null)
    setPreviewUrl(null)
    setPlace(null)
    setCaption('')
    setRating(null)
    setAudience('public')
    setError(null)
    setPublishFailed(false)
    setStatus('idle')
  }

  if (status === 'done') {
    return (
      <section className="py-10 text-center">
        <Check size={32} className="mx-auto" aria-hidden />
        <p className="mt-3 font-medium">{t.success}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-md border border-line px-4 py-2"
        >
          {t.newPost}
        </button>
      </section>
    )
  }

  return (
    <section>
      <h1 className="text-xl font-semibold">{strings.pages.postTitle}</h1>

      {/* Photo */}
      <div className="mt-4">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />
        {previewUrl ? (
          <div>
            <img
              src={previewUrl}
              alt={t.photoPreviewAlt}
              className="aspect-square w-full rounded-md object-cover"
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
              className="mt-2 text-sm text-muted underline"
            >
              {t.changePhoto}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line text-muted"
          >
            <ImagePlus size={32} aria-hidden />
            <span className="font-medium text-fg">
              {status === 'compressing' ? t.steps.compressing : t.choosePhoto}
            </span>
            <span className="text-sm">{t.photoHint}</span>
          </button>
        )}
      </div>

      {/* Place */}
      <div className="mt-6">
        <h2 className="mb-2 text-sm font-medium">{t.place}</h2>
        {place ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <MapPin size={18} className="shrink-0 text-muted" aria-hidden />
              <p className="truncate font-medium">
                {place.name}
                {place.branch_name && (
                  <span className="font-normal text-muted"> · {place.branch_name}</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlace(null)}
              disabled={busy}
              className="shrink-0 text-sm text-muted underline"
            >
              {t.changePlace}
            </button>
          </div>
        ) : (
          <RestaurantSearch onSelect={setPlace} />
        )}
      </div>

      {/* Caption */}
      <div className="mt-6">
        <label htmlFor="caption" className="mb-2 block text-sm font-medium">
          {t.caption}
        </label>
        <textarea
          id="caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={MAX_CAPTION_LENGTH}
          rows={3}
          placeholder={t.captionPlaceholder}
          disabled={busy}
          className="w-full resize-none rounded-md border border-line px-3 py-2 outline-none focus:border-fg"
        />
        <p className="text-right text-xs text-muted">
          {caption.length}/{MAX_CAPTION_LENGTH}
        </p>
      </div>

      {/* Rating: tap a star to set, tap the same star again to clear */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium">{t.rating}</h2>
          {rating !== null && (
            <button
              type="button"
              onClick={() => setRating(null)}
              disabled={busy}
              className="text-sm text-muted underline"
            >
              {t.clearRating}
            </button>
          )}
        </div>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(rating === n ? null : n)}
              disabled={busy}
              aria-label={t.ratingStar(n)}
              aria-pressed={rating !== null && n <= rating}
              className="p-1"
            >
              <Star
                size={28}
                className={rating !== null && n <= rating ? 'fill-fg text-fg' : 'text-line'}
                aria-hidden
              />
            </button>
          ))}
        </div>
      </div>

      {/* Audience */}
      <div className="mt-6">
        <h2 className="mb-2 text-sm font-medium">{t.audience}</h2>
        <div className="grid grid-cols-2 gap-2">
          {(['public', 'followers'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAudience(value)}
              disabled={busy}
              aria-pressed={audience === value}
              className={`rounded-md border px-3 py-2 ${
                audience === value ? 'border-fg bg-fg text-bg' : 'border-line'
              }`}
            >
              {value === 'public' ? t.audiencePublic : t.audienceFollowers}
            </button>
          ))}
        </div>
      </div>

      {/* Status, error, publish / retry */}
      <div className="mt-8">
        {error && (
          <p className="mb-3 text-sm" role="alert">
            {error}
          </p>
        )}
        {!image || !place ? (
          <p className="mb-3 text-sm text-muted">{t.needPhotoAndPlace}</p>
        ) : null}
        <button
          type="button"
          onClick={() => void handlePublish()}
          disabled={!canPublish}
          aria-live="polite"
          className="w-full rounded-md bg-fg py-3 font-medium text-bg disabled:opacity-40"
        >
          {busy && status !== 'compressing'
            ? t.steps[status as PublishStep]
            : publishFailed
              ? strings.common.retry
              : t.publish}
        </button>
      </div>
    </section>
  )
}
