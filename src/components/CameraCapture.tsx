import { CameraOff, Image as ImageIcon, RefreshCcw } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { strings } from '../constants/strings'
import { ASPECT_RATIO, centerCrop, type PhotoAspect } from '../lib/photoAspect'
import AspectToggle from './AspectToggle'

type Facing = 'environment' | 'user'
type CameraState = 'starting' | 'ready' | 'denied' | 'unavailable'

type Props = {
  // Called with a photo taken by the shutter or picked from the gallery.
  onFile: (file: File, source: 'camera' | 'gallery') => void
  aspect: PhotoAspect // viewfinder + captured photo shape
  onAspectChange: (aspect: PhotoAspect) => void
  busy?: boolean // e.g. while the photo is being compressed
  busyLabel?: string
}

const MAX_VIEWFINDER_VH = 62 // viewfinder is never taller than this share of the screen

// Live camera viewfinder (3:4 or 4:3) with shutter, gallery and flip buttons.
// Falls back to a "choose from gallery" screen when the camera cannot be used.
export default function CameraCapture({
  onFile,
  aspect,
  onAspectChange,
  busy = false,
  busyLabel,
}: Props) {
  const t = strings.post.camera
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [facing, setFacing] = useState<Facing>('environment')
  const [state, setState] = useState<CameraState>('starting')
  const [canFlip, setCanFlip] = useState(false)

  // Start the camera; stop it when the facing mode changes or the screen closes.
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false

    async function start() {
      setState('starting')
      // getUserMedia only exists on HTTPS pages or localhost.
      if (!navigator.mediaDevices?.getUserMedia) {
        setState('unavailable')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => undefined)
        }
        setState('ready')
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled) setCanFlip(devices.filter((d) => d.kind === 'videoinput').length > 1)
      } catch (err) {
        if (cancelled) return
        const name = err instanceof DOMException ? err.name : ''
        setState(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable')
      }
    }

    void start()
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [facing])

  function pickFromGallery() {
    fileInput.current?.click()
  }

  function handleGalleryFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again
    if (file) onFile(file, 'gallery')
  }

  // Grab the current frame, cropped to the chosen shape exactly like the on-screen viewfinder.
  function takePhoto() {
    const video = videoRef.current
    if (!video || state !== 'ready' || busy) return
    const vw = video.videoWidth
    const vh = video.videoHeight
    if (!vw || !vh) return

    const { sx, sy, sw, sh } = centerCrop(vw, vh, ASPECT_RATIO[aspect])

    const canvas = document.createElement('canvas')
    canvas.width = sw
    canvas.height = sh
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (facing === 'user') {
      // Front camera preview is mirrored; keep the photo the same as what the user saw.
      ctx.translate(sw, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh)
    canvas.toBlob(
      (blob) => {
        if (blob) onFile(new File([blob], 'camera.jpg', { type: 'image/jpeg' }), 'camera')
      },
      'image/jpeg',
      0.92,
    )
  }

  const hiddenInput = (
    <input
      ref={fileInput}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={handleGalleryFile}
      className="hidden"
    />
  )

  // Fallback: no camera or permission denied -> gallery picker.
  if (state === 'denied' || state === 'unavailable') {
    return (
      <div>
        {hiddenInput}
        <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-line px-8 text-center">
          <CameraOff size={36} className="text-muted" aria-hidden />
          <p className="font-medium">{t.noCameraTitle}</p>
          <p className="text-sm text-muted">
            {state === 'denied' ? t.deniedBody : t.unavailableBody}
          </p>
          <button
            type="button"
            onClick={pickFromGallery}
            disabled={busy}
            className="mt-3 flex items-center gap-2 rounded-full bg-fg px-5 py-3 font-medium text-bg disabled:opacity-40"
          >
            <ImageIcon size={18} aria-hidden />
            {busy && busyLabel ? busyLabel : t.chooseFromGallery}
          </button>
          <p className="text-xs text-muted">{strings.post.photoHint}</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      {hiddenInput}
      <div className="mb-3">
        <AspectToggle value={aspect} onChange={onAspectChange} disabled={busy} />
      </div>
      {/* Frame: width is capped so it fits the screen; the height comes from padding-top
          (a % of the width), which animates smoothly when the shape changes. */}
      <div
        className="relative mx-auto w-full overflow-hidden rounded-2xl bg-black transition-all duration-300 ease-out"
        style={{
          maxWidth: `calc(${MAX_VIEWFINDER_VH}svh * ${ASPECT_RATIO[aspect]})`,
          paddingTop: `${100 / ASPECT_RATIO[aspect]}%`,
        }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label={t.viewfinderLabel}
          className={`absolute inset-0 h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
        />
        {(state === 'starting' || busy) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm text-white">
            {busy && busyLabel ? busyLabel : t.starting}
          </div>
        )}
      </div>

      {/* Controls: gallery · shutter · flip */}
      <div className="mt-6 grid grid-cols-3 items-center">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={pickFromGallery}
            disabled={busy}
            aria-label={t.chooseFromGallery}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-line disabled:opacity-40"
          >
            <ImageIcon size={22} aria-hidden />
          </button>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={takePhoto}
            disabled={state !== 'ready' || busy}
            aria-label={t.shutter}
            className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-fg transition active:scale-95 disabled:opacity-40"
          >
            <span className="h-16 w-16 rounded-full bg-fg" />
          </button>
        </div>

        <div className="flex justify-center">
          {canFlip && (
            <button
              type="button"
              onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
              disabled={busy || state !== 'ready'}
              aria-label={t.flip}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-line disabled:opacity-40"
            >
              <RefreshCcw size={22} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
