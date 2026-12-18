import { describe, expect, test, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { countImages, downloadKnowledgeImages, KNOWLEDGE_IMAGE_BUCKET, loadThumbnails, signImages, type KnowledgeImageRow } from './images'
import { imageSize, KNOWLEDGE_IMAGE_URL_SECONDS, pickStepImage, type KnowledgeImageView } from './image-view'
import { SOP_IMAGE_BUCKET } from '@/lib/sources/sop'

const row = (item_id: string, ord: number, storage_path = `sop/aa/${item_id}-${ord}.png`): KnowledgeImageRow => ({
  item_id,
  ord,
  storage_path,
  caption: `Figure ${ord + 1}`,
  width: 800,
  height: 500,
})

/** A Supabase client stub: one table query result, and a storage bucket. */
function fakeDb(opts: {
  rows?: unknown[]
  signed?: { path: string; signedUrl: string; error?: string | null }[]
  signError?: Error
  download?: (path: string) => { data: Blob | null; error: Error | null }
}) {
  const createSignedUrls = vi.fn(async () => (opts.signError ? { data: null, error: opts.signError } : { data: opts.signed ?? [], error: null }))
  const download = vi.fn(async (path: string) => opts.download?.(path) ?? { data: null, error: new Error('no') })
  const from = vi.fn(() => ({ createSignedUrls, download }))
  const query: Record<string, unknown> = {}
  for (const m of ['select', 'in', 'lt', 'order', 'limit', 'range']) query[m] = vi.fn(() => query)
  query.then = (resolve: (v: unknown) => unknown) => resolve({ data: opts.rows ?? [], error: null })
  const db = { from: vi.fn(() => query), storage: { from } } as unknown as SupabaseClient
  return { db, from, createSignedUrls, download, query }
}

describe('signImages (signed URL helper)', () => {
  test('signs every distinct path once, in the private bucket, with a short expiry', async () => {
    const rows = [row('a', 0, 'sop/aa/x.png'), row('b', 0, 'sop/aa/x.png'), row('a', 1, 'sop/bb/y.png')]
    const { db, from, createSignedUrls } = fakeDb({
      signed: [
        { path: 'sop/aa/x.png', signedUrl: 'https://s.test/x?token=1' },
        { path: 'sop/bb/y.png', signedUrl: 'https://s.test/y?token=2' },
      ],
    })
    const views = await signImages(db, rows)
    expect(from).toHaveBeenCalledWith(KNOWLEDGE_IMAGE_BUCKET)
    expect(createSignedUrls).toHaveBeenCalledTimes(1)
    expect(createSignedUrls).toHaveBeenCalledWith(['sop/aa/x.png', 'sop/bb/y.png'], KNOWLEDGE_IMAGE_URL_SECONDS)
    expect(KNOWLEDGE_IMAGE_URL_SECONDS).toBeLessThanOrEqual(15 * 60)
    expect(views.map((v) => [v.itemId, v.ord, v.url])).toEqual([
      ['a', 0, 'https://s.test/x?token=1'],
      ['b', 0, 'https://s.test/x?token=1'],
      ['a', 1, 'https://s.test/y?token=2'],
    ])
    expect(views[0]).toMatchObject({ caption: 'Figure 1', width: 800, height: 500 })
  })

  test('a path RLS refuses to sign gets no URL (not shown), the others still do', async () => {
    const { db } = fakeDb({
      signed: [
        { path: 'p1', signedUrl: '', error: 'Object not found' },
        { path: 'p2', signedUrl: 'https://s.test/p2' },
      ],
    })
    const views = await signImages(db, [row('a', 0, 'p1'), row('a', 1, 'p2')])
    expect(views.map((v) => v.url)).toEqual([null, 'https://s.test/p2'])
  })

  test('nothing to sign: no request', async () => {
    const { db, createSignedUrls } = fakeDb({})
    expect(await signImages(db, [])).toEqual([])
    expect(createSignedUrls).not.toHaveBeenCalled()
  })

  test('the bucket is the one SOP ingestion writes to', () => {
    expect(KNOWLEDGE_IMAGE_BUCKET).toBe(SOP_IMAGE_BUCKET)
  })
})

describe('loadThumbnails', () => {
  test('groups by item and asks only for the first pictures of each', async () => {
    const { db, query } = fakeDb({
      rows: [row('a', 0), row('a', 1), row('b', 0)],
      signed: [row('a', 0), row('a', 1), row('b', 0)].map((r) => ({ path: r.storage_path, signedUrl: `https://s.test/${r.storage_path}` })),
    })
    const map = await loadThumbnails(db, ['a', 'b'], 2)
    expect(query.lt).toHaveBeenCalledWith('ord', 2)
    expect(map.get('a')?.map((v) => v.ord)).toEqual([0, 1])
    expect(map.get('b')).toHaveLength(1)
  })

  test('never throws: a signing failure means no thumbnails', async () => {
    const { db } = fakeDb({ rows: [row('a', 0)], signError: new Error('storage down') })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await loadThumbnails(db, ['a'])).size).toBe(0)
  })
})

test('countImages counts rows per item', async () => {
  const { db } = fakeDb({ rows: [{ item_id: 'a' }, { item_id: 'a' }, { item_id: 'b' }] })
  expect([...(await countImages(db, ['a', 'b', 'c']))]).toEqual([
    ['a', 2],
    ['b', 1],
  ])
})

test('downloadKnowledgeImages: base64 of the first pictures, total of all, unreadable ones skipped', async () => {
  const { db, download } = fakeDb({
    rows: [row('a', 0, 'p0'), row('a', 1, 'p1'), row('a', 2, 'p2')],
    download: (path) => (path === 'p1' ? { data: null, error: new Error('gone') } : { data: new Blob([path], { type: 'image/png' }), error: null }),
  })
  const { images, total } = await downloadKnowledgeImages(db, 'a', 2)
  expect(total).toBe(3)
  expect(download).toHaveBeenCalledTimes(2)
  expect(images).toEqual([{ ord: 0, caption: 'Figure 1', width: 800, height: 500, mimeType: 'image/png', data: Buffer.from('p0').toString('base64') }])
})

describe('pickStepImage', () => {
  const view = (ord: number, caption: string | null, url: string | null = `u${ord}`): KnowledgeImageView => ({
    itemId: 'a',
    ord,
    caption,
    url,
    width: 10,
    height: 10,
  })

  test('the picture whose caption fits the step best', () => {
    const imgs = [view(0, 'Figure 1: Users form'), view(1, 'Figure 2: Mail Options form, Mail Method field')]
    expect(pickStepImage('In Mail Options set Mail Method to Office 365', imgs)?.ord).toBe(1)
  })

  test('Hebrew prefixes still match', () => {
    const imgs = [view(0, 'איור 1: משתמשים'), view(1, 'איור 2: הגדרות דואר')]
    expect(pickStepImage('פתח את מסך ההגדרות של הדואר', imgs)?.ord).toBe(1)
  })

  test('first usable picture when nothing matches; none without URLs', () => {
    expect(pickStepImage('unrelated', [view(0, null, null), view(1, 'x'), view(2, 'y')])?.ord).toBe(1)
    expect(pickStepImage('x', [view(0, 'x', null)])).toBeNull()
  })
})

test('imageSize reserves a box even when the size is unknown', () => {
  expect(imageSize({ width: 640, height: 480 })).toEqual({ width: 640, height: 480 })
  expect(imageSize({ width: null, height: 0 })).toEqual({ width: 1200, height: 750 })
})
