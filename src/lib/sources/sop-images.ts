import type { createAdminClient } from '@/lib/supabase/admin'
import { SOP_IMAGE_BUCKET, type SopImageStore } from './sop'

/**
 * Screenshots from the SOP PDFs: PNGs in the private Storage bucket `knowledge-images`
 * (content-addressed, `sop/<hash>.png`, so a picture shared by two documents is stored once) and one
 * `public.knowledge_images` row per picture per knowledge item, in reading order
 * (supabase/migrations/0005_knowledge_images.sql).
 */
export function supabaseSopImageStore(db: ReturnType<typeof createAdminClient>, ownerId: string): SopImageStore {
  return {
    async put(path, png) {
      const { error } = await db.storage.from(SOP_IMAGE_BUCKET).upload(path, png, { contentType: 'image/png', upsert: true })
      if (error) throw error
    },
    async link(itemId, images) {
      const del = await db.from('knowledge_images').delete().eq('item_id', itemId)
      if (del.error) throw del.error
      if (images.length === 0) return
      const ins = await db.from('knowledge_images').insert(
        images.map((i) => ({
          owner_id: ownerId,
          item_id: itemId,
          storage_path: i.storagePath,
          page: i.page,
          ord: i.ord,
          caption: i.caption,
          width: i.width,
          height: i.height,
        })),
      )
      if (ins.error) throw ins.error
    },
  }
}
