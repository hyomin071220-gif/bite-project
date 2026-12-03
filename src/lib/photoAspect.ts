import type { CSSProperties } from 'react'

// Post photos are either portrait (3:4) or landscape (4:3).
export type PhotoAspect = 'portrait' | 'landscape'

// width / height
export const ASPECT_RATIO: Record<PhotoAspect, number> = {
  portrait: 3 / 4,
  landscape: 4 / 3,
}

export function aspectOf(width: number, height: number): PhotoAspect {
  return width > height ? 'landscape' : 'portrait'
}

// Largest centered rectangle with the given ratio inside a width x height source.
export function centerCrop(width: number, height: number, ratio: number) {
  let sw = width
  let sh = height
  if (width / height > ratio) sw = Math.round(height * ratio)
  else sh = Math.round(width / ratio)
  return { sx: Math.round((width - sw) / 2), sy: Math.round((height - sh) / 2), sw, sh }
}

// Photo frame that keeps its ratio and is never taller than maxHeightVh of the screen.
// Use with "w-full mx-auto".
export function photoFrameStyle(aspect: PhotoAspect, maxHeightVh: number): CSSProperties {
  const ratio = ASPECT_RATIO[aspect]
  return {
    aspectRatio: String(ratio),
    maxWidth: `calc(${maxHeightVh}svh * ${ratio})`,
  }
}
