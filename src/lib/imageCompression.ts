// Validate and compress a photo in the browser before upload (no extra library).
// Output is always JPEG: small, and every browser can show it.

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_INPUT_BYTES = 20 * 1024 * 1024 // file picked on the device
export const MAX_OUTPUT_BYTES = 5 * 1024 * 1024 // same as the post-photos bucket limit
const MAX_SIDE = 1600 // longest side in pixels after resize
const JPEG_QUALITY = 0.82

export type ImageCheck = 'ok' | 'unsupportedType' | 'tooLarge'

export function checkImageFile(file: File): ImageCheck {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'unsupportedType'
  if (file.size > MAX_INPUT_BYTES) return 'tooLarge'
  return 'ok'
}

async function loadBitmap(file: File): Promise<ImageBitmap> {
  // 'from-image' applies the EXIF rotation, so phone photos are not sideways.
  return createImageBitmap(file, { imageOrientation: 'from-image' })
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed'))),
      'image/jpeg',
      quality,
    )
  })
}

// Resize so the longest side is at most MAX_SIDE, then encode as JPEG.
export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await loadBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas not supported')
  // White background so transparent PNG/WebP areas do not turn black in JPEG.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let blob = await canvasToBlob(canvas, JPEG_QUALITY)
  if (blob.size > MAX_OUTPUT_BYTES) blob = await canvasToBlob(canvas, 0.6)
  if (blob.size > MAX_OUTPUT_BYTES) throw new Error('Image still too large after compression')
  return blob
}
