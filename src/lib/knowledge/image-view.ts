import { wordForms, words } from './terms'

/**
 * A knowledge screenshot as the signed-in UI gets it: a short-lived signed URL (private bucket
 * `knowledge-images`, migration 0005) plus what is needed to reserve its box before it loads. Pure, so
 * client components can import it.
 */
export type KnowledgeImageView = {
  itemId: string
  /** 0-based position among the item's pictures; marker "[Screenshot N]" shows ord N-1. */
  ord: number
  url: string | null
  caption: string | null
  width: number | null
  height: number | null
}

/** Signed URLs for the owner's UI: short-lived, never public. */
export const KNOWLEDGE_IMAGE_URL_SECONDS = 15 * 60

/** Thumbnails loaded per cited item (the step picks the one whose caption fits it best). */
export const THUMBNAILS_PER_ITEM = 3

/** Box for an image of unknown size: a typical screenshot shape, so nothing jumps when it loads. */
export const FALLBACK_SIZE = { width: 1200, height: 750 }

export function imageSize(img: Pick<KnowledgeImageView, 'width' | 'height'>): { width: number; height: number } {
  return img.width && img.height && img.width > 0 && img.height > 0 ? { width: img.width, height: img.height } : FALLBACK_SIZE
}

const STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'figure', 'את', 'של', 'עם', 'איור'])

/**
 * The screenshot that best illustrates a step: among the cited items' pictures (in citation order), the
 * one whose caption shares the most words with the step; the first picture when no caption matches.
 */
export function pickStepImage(stepText: string, images: KnowledgeImageView[]): KnowledgeImageView | null {
  const usable = images.filter((i) => i.url)
  if (usable.length === 0) return null
  const stepForms = new Set(words(stepText).flatMap(wordForms))
  let best = usable[0]
  let bestScore = 0
  for (const img of usable) {
    const score = new Set(words(img.caption ?? '').filter((w) => w.length > 2 && !STOP.has(w) && wordForms(w).some((f) => stepForms.has(f)))).size
    if (score > bestScore) [best, bestScore] = [img, score]
  }
  return best
}
