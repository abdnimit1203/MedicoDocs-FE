/** Small enough to keep thousands, large enough to still read handwriting. */
const MAX_SIDES = [1600, 1300]
const QUALITIES = [0.8, 0.7, 0.6, 0.5]
const TARGET_BYTES = 220 * 1024

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This image could not be opened. Try a JPG or PNG photo.'))
    img.src = src
  })
}

function draw(img: HTMLImageElement, maxSide: number, quarterTurn: boolean): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.round(img.naturalWidth * scale)
  const height = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = quarterTurn ? height : width
  canvas.height = quarterTurn ? width : height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser could not prepare this photo.')
  // WebP and JPEG turn see-through areas black without this.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  if (quarterTurn) {
    ctx.translate(height, 0)
    ctx.rotate(Math.PI / 2)
  }
  ctx.drawImage(img, 0, 0, width, height)
  return canvas
}

const bytesOf = (dataUrl: string) => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75)

/** Shrinks (and optionally turns) a photo to about 200 KB, in the browser, before it is uploaded. */
export function shrinkPhoto(img: HTMLImageElement, quarterTurn = false): string {
  let smallest = ''
  for (const side of MAX_SIDES) {
    const canvas = draw(img, side, quarterTurn)
    // Safari can't write WebP and quietly gives back a PNG, so check what came out.
    const type = canvas.toDataURL('image/webp', 0.1).startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'
    for (const quality of QUALITIES) {
      smallest = canvas.toDataURL(type, quality)
      if (bytesOf(smallest) <= TARGET_BYTES) return smallest
    }
  }
  return smallest
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < 2) {
    value /= 1024
    unit++
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}
