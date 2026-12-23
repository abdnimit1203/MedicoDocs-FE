'use client'

import React, { useRef, useState } from 'react'
import { Camera, Loader2, RotateCw, Upload, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth, IMedicalRecord } from '@/lib/api'

type ImageRef = NonNullable<IMedicalRecord['imageRef']>

interface DocumentScannerProps {
  image?: ImageRef
  onChange: (image: ImageRef) => void
  onZoom: () => void
}

const LONG_SIDE = 2000

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This image could not be opened. Try a JPG or PNG photo.'))
    img.src = src
  })
}

/** Shrinks (and optionally turns) the photo so it uploads quickly on mobile data. */
function toJpeg(img: HTMLImageElement, quarterTurn: boolean): string {
  const scale = Math.min(1, LONG_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.round(img.naturalWidth * scale)
  const height = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = quarterTurn ? height : width
  canvas.height = quarterTurn ? width : height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser could not prepare this photo.')
  if (quarterTurn) {
    ctx.translate(height, 0)
    ctx.rotate(Math.PI / 2)
  }
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

export function DocumentScanner({ image, onChange, onZoom }: DocumentScannerProps) {
  const { getToken } = useAuth()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)

  const upload = async (src: string, quarterTurn: boolean) => {
    setBusy(quarterTurn ? 'Turning the photo' : 'Uploading the photo')
    setError('')
    try {
      const file = toJpeg(await loadImage(src), quarterTurn)
      const res = await fetchWithAuth('/records/upload-image', await getToken(), {
        method: 'POST',
        body: JSON.stringify({ file, fileName: `document_${Date.now()}.jpg` }),
      })
      onChange(res.data)
    } catch (err: any) {
      setError(err.message || 'The photo did not upload. Please try again.')
    } finally {
      setBusy('')
    }
  }

  const choose = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be chosen again
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Please choose a photo (JPG or PNG).')
    const url = URL.createObjectURL(file)
    await upload(url, false)
    URL.revokeObjectURL(url)
  }

  const src = image?.url || image?.thumbnail

  return (
    <div className="space-y-2">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={choose} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={choose} />

      {busy ? (
        <div role="status" className="h-40 rounded-md border border-line bg-desk flex items-center justify-center gap-2 text-muted">
          <Loader2 className="w-5 h-5 animate-spin" /> {busy}
        </div>
      ) : src ? (
        <>
          <button type="button" onClick={onZoom} aria-label="View the photo full size" className="block w-full rounded-md border border-line bg-desk p-2 cursor-zoom-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="The saved document" className="mx-auto max-h-64 lg:max-h-[58vh] object-contain" />
          </button>
          <div className="flex gap-4">
            <button type="button" onClick={() => upload(src, true)} className="btn-text"><RotateCw className="w-4 h-4" /> Turn</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-text"><Upload className="w-4 h-4" /> Replace</button>
            <button type="button" onClick={() => onChange({ url: '', thumbnail: '' })} className="btn-text"><X className="w-4 h-4" /> Remove</button>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => cameraRef.current?.click()} className="h-28 rounded-md border-2 border-dashed border-line hover:border-rx flex flex-col items-center justify-center gap-2 font-semibold">
            <Camera className="w-6 h-6 text-rx" /> Take a photo
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="h-28 rounded-md border-2 border-dashed border-line hover:border-rx flex flex-col items-center justify-center gap-2 font-semibold">
            <Upload className="w-6 h-6 text-rx" /> Choose a photo
          </button>
        </div>
      )}
      {error && <p role="alert" className="p-3 rounded-md bg-rx-wash text-rx-dark text-[15px]">{error}</p>}
    </div>
  )
}
