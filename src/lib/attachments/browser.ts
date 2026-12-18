'use client'

import { confirmAttachmentAction, prepareAttachmentUploadAction, type UploadFailure } from './actions'
import type { AttachmentView } from './repo'
import { ATTACHMENTS_BUCKET, MAX_ATTACHMENT_BYTES, scaledSize, type AcceptedImageType } from './rules'

/** An image ready to upload: downscaled when it was very large, with its pixel size. */
export type PreparedImage = { file: File; width?: number; height?: number }

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

function renamed(name: string, type: string): string {
  const ext = type === 'image/png' ? 'png' : type === 'image/jpeg' ? 'jpg' : 'webp'
  return /\.[a-z0-9]+$/i.test(name) ? name.replace(/\.[a-z0-9]+$/i, `.${ext}`) : `${name}.${ext}`
}

/**
 * Scales an image down to MAX_IMAGE_EDGE on its long edge (text stays readable; files stay small).
 * PNG stays PNG unless that is still too big, then WebP. GIFs are left alone (they may be animated).
 * Falls back to the original file when the browser cannot decode it.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.type === 'image/gif' || typeof createImageBitmap !== 'function') return { file }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return { file }
  }
  const { width, height } = bitmap
  const target = scaledSize(width, height)
  if (!target && file.size <= MAX_ATTACHMENT_BYTES) {
    bitmap.close()
    return { file, width, height }
  }
  const size = target ?? { width, height }
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const g = canvas.getContext('2d')
  if (!g) {
    bitmap.close()
    return { file, width, height }
  }
  g.imageSmoothingQuality = 'high'
  g.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()
  const first = file.type === 'image/png' ? 'image/png' : file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
  let blob = await toBlob(canvas, first, first === 'image/png' ? undefined : 0.9)
  if (!blob || blob.size > MAX_ATTACHMENT_BYTES) blob = (await toBlob(canvas, 'image/webp', 0.9)) ?? blob
  if (!blob || !['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) return { file, width, height }
  return { file: new File([blob], renamed(file.name || 'screenshot', blob.type), { type: blob.type }), ...size }
}

export type UploadResult = { ok: true; attachment: AttachmentView } | { ok: false; reason: UploadFailure }

/** Uploads one prepared image to the case: signed upload token, direct upload, then the row. */
export async function uploadAttachment(caseId: string, img: PreparedImage): Promise<UploadResult> {
  const meta = {
    caseId,
    mime: img.file.type as AcceptedImageType,
    size: img.file.size,
    filename: img.file.name,
    width: img.width,
    height: img.height,
  }
  const ticket = await prepareAttachmentUploadAction(meta)
  if (!ticket.ok) return ticket
  // Loaded on first upload, not with the page: the Supabase client is the biggest thing in the bundle.
  const { createBrowserClient } = await import('@/lib/supabase/browser')
  const { error } = await createBrowserClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .uploadToSignedUrl(ticket.path, ticket.token, img.file, { contentType: img.file.type })
  if (error) return { ok: false, reason: 'error' }
  return confirmAttachmentAction({ ...meta, path: ticket.path })
}
