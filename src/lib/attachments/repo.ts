import type { Ctx } from '@/lib/cases/repo'
import { ATTACHMENTS_BUCKET, SIGNED_URL_SECONDS } from './rules'

/** One case_attachments row as the app uses it. */
export type AttachmentRow = {
  id: string
  case_id: string
  created_at: string
  storage_path: string
  mime: string | null
  filename: string | null
  size_bytes: number | null
  width: number | null
  height: number | null
}

/** What the owner's UI gets: the row plus a short-lived signed URL (never a public one). */
export type AttachmentView = {
  id: string
  filename: string
  mime: string
  width: number | null
  height: number | null
  url: string | null
}

const COLUMNS = 'id, case_id, created_at, storage_path, mime, filename, size_bytes, width, height'

export async function listAttachmentRows({ db }: Ctx, caseId: string): Promise<AttachmentRow[]> {
  const { data, error } = await db
    .from('case_attachments')
    .select(COLUMNS)
    .eq('case_id', caseId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as AttachmentRow[]
}

export async function countAttachments({ db }: Ctx, caseId: string): Promise<number> {
  const { count, error } = await db.from('case_attachments').select('id', { count: 'exact', head: true }).eq('case_id', caseId)
  if (error) throw error
  return count ?? 0
}

export async function insertAttachmentRow(
  { db, ownerId }: Ctx,
  row: Omit<AttachmentRow, 'id' | 'created_at'>,
): Promise<AttachmentRow> {
  const { data, error } = await db
    .from('case_attachments')
    .insert({ ...row, owner_id: ownerId })
    .select(COLUMNS)
    .single()
  if (error) throw error
  return data as AttachmentRow
}

export async function getAttachmentRow({ db }: Ctx, id: string): Promise<AttachmentRow | null> {
  const { data, error } = await db.from('case_attachments').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw error
  return (data as AttachmentRow | null) ?? null
}

/** Removes the stored file, then the row. */
export async function deleteAttachment({ db }: Ctx, row: AttachmentRow): Promise<void> {
  const { error: sErr } = await db.storage.from(ATTACHMENTS_BUCKET).remove([row.storage_path])
  if (sErr) throw sErr
  const { error } = await db.from('case_attachments').delete().eq('id', row.id)
  if (error) throw error
}

export async function createUploadTicket({ db }: Ctx, path: string): Promise<{ path: string; token: string }> {
  const { data, error } = await db.storage.from(ATTACHMENTS_BUCKET).createSignedUploadUrl(path)
  if (error) throw error
  return { path: data.path, token: data.token }
}

export async function removeObject({ db }: Ctx, path: string): Promise<void> {
  await db.storage.from(ATTACHMENTS_BUCKET).remove([path])
}

/** Rows with signed URLs (short expiry) for the owner's own UI. */
export async function attachmentViews(ctx: Ctx, rows: AttachmentRow[]): Promise<AttachmentView[]> {
  if (rows.length === 0) return []
  const { data, error } = await ctx.db.storage
    .from(ATTACHMENTS_BUCKET)
    .createSignedUrls(
      rows.map((r) => r.storage_path),
      SIGNED_URL_SECONDS,
    )
  if (error) throw error
  const byPath = new Map((data ?? []).map((s) => [s.path, s.signedUrl]))
  return rows.map((r) => ({
    id: r.id,
    filename: r.filename ?? 'screenshot',
    mime: r.mime ?? 'image/png',
    width: r.width,
    height: r.height,
    url: byPath.get(r.storage_path) ?? null,
  }))
}

/** One stored image, base64-encoded, for the Claude connector. */
export type AttachmentImage = {
  filename: string
  mimeType: string
  width: number | null
  height: number | null
  sizeBytes: number
  data: string
}

/** Downloads every image of a case (service-role client in the connector). Unreadable files are skipped with a note. */
export async function downloadAttachments(
  ctx: Ctx,
  caseId: string,
): Promise<{ images: AttachmentImage[]; missing: string[] }> {
  const rows = await listAttachmentRows(ctx, caseId)
  const images: AttachmentImage[] = []
  const missing: string[] = []
  for (const r of rows) {
    const { data, error } = await ctx.db.storage.from(ATTACHMENTS_BUCKET).download(r.storage_path)
    if (error || !data) {
      missing.push(r.filename ?? r.storage_path)
      continue
    }
    const bytes = Buffer.from(await data.arrayBuffer())
    images.push({
      filename: r.filename ?? 'screenshot',
      mimeType: r.mime ?? data.type ?? 'image/png',
      width: r.width,
      height: r.height,
      sizeBytes: bytes.length,
      data: bytes.toString('base64'),
    })
  }
  return { images, missing }
}
