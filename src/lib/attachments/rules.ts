/**
 * Attachment rules shared by the browser (picker), the server actions and the Claude connector.
 * Pure: no DOM, no Supabase.
 */

export const ATTACHMENTS_BUCKET = 'case-attachments'

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
export type AcceptedImageType = (typeof ACCEPTED_IMAGE_TYPES)[number]

/** Per file, after the browser has downscaled it. Matches the bucket's file_size_limit. */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
export const MAX_ATTACHMENTS_PER_CASE = 8
/** Long edge the browser scales big images down to: screen text stays readable, files stay small. */
export const MAX_IMAGE_EDGE = 2000
/** Signed URLs for the owner's own UI. */
export const SIGNED_URL_SECONDS = 10 * 60

const EXT: Record<AcceptedImageType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export function isAcceptedImageType(mime: string): mime is AcceptedImageType {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(mime)
}

export type RejectReason = 'type' | 'size' | 'count'

export function checkAttachment(file: { type: string; size: number }): RejectReason | null {
  if (!isAcceptedImageType(file.type)) return 'type'
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) return 'size'
  return null
}

/**
 * Splits newly picked files into accepted and rejected ones, given how many the case already has.
 * Files past the per-case limit are rejected with 'count', in the order they were picked.
 */
export function partitionAttachments<F extends { type: string; size: number }>(
  existingCount: number,
  files: F[],
): { accepted: F[]; rejected: { file: F; reason: RejectReason }[] } {
  const accepted: F[] = []
  const rejected: { file: F; reason: RejectReason }[] = []
  for (const file of files) {
    const reason = checkAttachment(file) ?? (existingCount + accepted.length >= MAX_ATTACHMENTS_PER_CASE ? 'count' : null)
    if (reason) rejected.push({ file, reason })
    else accepted.push(file)
  }
  return { accepted, rejected }
}

/** Target size for an image whose long edge exceeds `max`; null when it already fits. */
export function scaledSize(width: number, height: number, max = MAX_IMAGE_EDGE): { width: number; height: number } | null {
  const long = Math.max(width, height)
  if (long <= max) return null
  const k = max / long
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `<owner>/<case>/<id>.<ext>`: the storage RLS policies key on the first two folders. */
export function attachmentPath(ownerId: string, caseId: string, attachmentId: string, mime: AcceptedImageType): string {
  for (const [k, v] of Object.entries({ ownerId, caseId, attachmentId })) {
    if (!UUID.test(v)) throw new Error(`${k} must be a uuid`)
  }
  return `${ownerId}/${caseId}/${attachmentId}.${EXT[mime]}`
}

/** True when `path` sits under the owner's folder for this case (and nowhere else). */
export function isOwnedCasePath(path: string, ownerId: string, caseId: string): boolean {
  const parts = path.split('/')
  return (
    parts.length === 3 &&
    parts[0] === ownerId &&
    parts[1] === caseId &&
    /^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/i.test(parts[2])
  )
}

/** A safe display name: no folders, no control characters, at most 120 characters. */
export function cleanFilename(name: string | null | undefined, fallback = 'screenshot'): string {
  const base = String(name ?? '').split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  return (base || fallback).slice(0, 120)
}
