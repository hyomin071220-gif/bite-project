import { ArrowLeft, Check, MapPin, Star, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import AspectToggle from '../components/AspectToggle'
import CameraCapture from '../components/CameraCapture'
import RestaurantSearch from '../components/RestaurantSearch'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { BADGES, badgeLabel, type Badge } from '../lib/badges'
import { MAX_CAPTION_LENGTH, MAX_ORDER_TIP_LENGTH, publishPost, type PublishStep } from '../lib/createPost'
import { checkImageFile, compressImage } from '../lib/imageCompression'
import { photoFrameStyle, type PhotoAspect } from '../lib/photoAspect'
import type { Audience, Restaurant } from '../lib/types'

type Status = 'idle' | 'compressing' | PublishStep | 'done'
type Source = { file: File; from: 'camera' | 'gallery' }

const MAX_PREVIEW_VH = 62

function isNetworkError(error: unknown): boolean {
  const m =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message).toLowerCase()
      : ''
  return m.includes('failed to fetch') || m.includes('network')
}

// Two-step post creation (camera first):
// 1) camera viewfinder or gallery -> 2) preview + place, rating, one-line caption, audience -> publish.
export default function PostPage() {
  const { session } = useAuth()
  const t = strings.post

  const [image, setImage] = useState<Blob | null>(null) // compressed JPEG
  const [source, setSource] = useState<Source | null>(null) // original, for re-cropping
  const [cameraAspect, setCameraAspect] = useState<PhotoAspect>('portrait')
  const [photoAspect, setPhotoAspect] = useState<PhotoAspect>('portrait')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [place, setPlace] = useState<Restaurant | null>(null)
  const [caption, setCaption] = useState('')
  const [orderTip, setOrderTip] = useState('')
  const [badge, setBadge] = useState<Badge | null>(null)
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

  // Crop to the shape + compress, then show the preview.
  async function process(file: File, aspect: PhotoAspect | 'auto') {
    setStatus('compressing')
    try {
      const result = await compressImage(file, aspect)
      setImage(result.blob)
      setPhotoAspect(result.aspect)
      setPreviewUrl(URL.createObjectURL(result.blob))
    } catch {
      setError(t.errors.compressFailed)
    }
    setStatus('idle')
  }

  // Same validation for camera shots and gallery picks.
  // Camera shots already have the chosen shape; gallery photos start with their own orientation.
  async function handleFile(file: File, from: Source['from']) {
    setError(null)

    const check = checkImageFile(file)
    if (check !== 'ok') {
      setError(t.errors[check])
      return
    }

    setSource({ file, from })
    await process(file, from === 'camera' ? cameraAspect : 'auto')
  }

  // Gallery photo: re-crop the original to the other shape.
  function changePhotoAspect(aspect: PhotoAspect) {
    if (!source || busy || aspect === photoAspect) return
    setError(null)
    void process(source.file, aspect)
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
          orderTip,
          badge,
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

  // Back to the camera. Place, rating and caption are kept.
  function retake() {
    if (busy) return
    setImage(null)
    setSource(null)
    setPreviewUrl(null)
    setError(null)
    setPublishFailed(false)
  }

  function reset() {
    setImage(null)
    setSource(null)
    setPreviewUrl(null)
    setPlace(null)
    setCaption('')
    setOrderTip('')
    setBadge(null)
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

  // Step 1: camera
  if (!image || !previewUrl) {
    return (
      <section>
        <h1 className="mb-4 text-center text-lg font-semibold">{strings.pages.postTitle}</h1>
        <CameraCapture
          onFile={(file, from) => void handleFile(file, from)}
          aspect={cameraAspect}
          onAspectChange={setCameraAspect}
          busy={status === 'compressing'}
          busyLabel={t.steps.compressing}
        />
        {error && (
          <p className="mt-4 text-center text-sm" role="alert">
            {error}
          </p>
        )}
      </section>
    )
  }

  // Step 2: preview + quick details
  return (
    <section>
      <div
        className="relative mx-auto w-full transition-all duration-300 ease-out"
        style={photoFrameStyle(photoAspect, MAX_PREVIEW_VH)}
      >
        <img
          src={previewUrl}
          alt={t.photoPreviewAlt}
          className="h-full w-full rounded-2xl object-cover"
        />
        <button
          type="button"
          onClick={retake}
          disabled={busy}
          className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          <ArrowLeft size={16} aria-hidden />
          {t.retake}
        </button>
      </div>

      {source?.from === 'gallery' && (
        <div className="mt-3">
          <AspectToggle value={photoAspect} onChange={changePhotoAspect} disabled={busy} />
        </div>
      )}

      <div className="mt-3 space-y-4 rounded-2xl border border-line bg-bg p-4">
        {/* 1) Place: inline search */}
        <div>
          {place ? (
            <div className="flex items-center justify-between gap-3 rounded-full border border-fg px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <MapPin size={18} className="shrink-0" aria-hidden />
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
                aria-label={t.changePlace}
                className="shrink-0 text-muted"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          ) : (
            <RestaurantSearch onSelect={setPlace} compact allowAdd />
          )}
        </div>

        {/* 2) Rating: big stars, tap the same star again to clear */}
        <div className="flex justify-center gap-1" role="group" aria-label={t.rating}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(rating === n ? null : n)}
              disabled={busy}
              aria-label={t.ratingStar(n)}
              aria-pressed={rating !== null && n <= rating}
              className="p-1.5 transition active:scale-90"
            >
              <Star
                size={40}
                strokeWidth={1.5}
                className={rating !== null && n <= rating ? 'fill-fg text-fg' : 'text-line'}
                aria-hidden
              />
            </button>
          ))}
        </div>

        {/* 3) One-line caption */}
        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={MAX_CAPTION_LENGTH}
          placeholder={t.captionPlaceholder}
          aria-label={t.caption}
          disabled={busy}
          className="w-full rounded-full border border-line px-4 py-2.5 outline-none focus:border-fg"
        />

        {/* 3a) Optional stamp badge: single choice, tap the active chip again to clear */}
        <div>
          <p id="badge-label" className="mb-2 text-xs font-bold tracking-wide text-muted">
            {t.badge}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="badge-label">
            {BADGES.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setBadge(badge === key ? null : key)}
                disabled={busy}
                aria-pressed={badge === key}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold tracking-wide transition active:scale-95 ${
                  badge === key ? 'border-fg bg-fg text-bg' : 'border-line text-fg'
                }`}
              >
                {badgeLabel(key)}
              </button>
            ))}
          </div>
        </div>

        {/* 3b) Optional order tip / recommended menu */}
        <textarea
          value={orderTip}
          onChange={(e) => setOrderTip(e.target.value)}
          maxLength={MAX_ORDER_TIP_LENGTH}
          placeholder={t.orderTipPlaceholder}
          aria-label={t.orderTip}
          disabled={busy}
          rows={2}
          className="w-full resize-none rounded-2xl border border-line px-4 py-2.5 outline-none focus:border-fg"
        />

        {/* 4) Audience pills + publish */}
        <div className="flex gap-2" role="group" aria-label={t.audience}>
          {(['public', 'followers'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAudience(value)}
              disabled={busy}
              aria-pressed={audience === value}
              className={`rounded-full border px-4 py-1.5 text-sm ${
                audience === value ? 'border-fg bg-fg text-bg' : 'border-line text-muted'
              }`}
            >
              {value === 'public' ? t.audiencePublic : t.audienceFollowers}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-sm" role="alert">
            {error}
          </p>
        )}
        {!place && <p className="text-sm text-muted">{t.needPlace}</p>}
        <button
          type="button"
          onClick={() => void handlePublish()}
          disabled={!canPublish}
          aria-live="polite"
          className="w-full rounded-full bg-fg py-3 font-medium text-bg disabled:opacity-40"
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
