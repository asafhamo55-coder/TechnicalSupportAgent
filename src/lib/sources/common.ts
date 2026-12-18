import type { KnowledgeInput } from '@/lib/knowledge/types'

/** Shared plumbing for the web source adapters (release notes, partner sites, priority-software.com pages). */

export type UpsertFn = (k: KnowledgeInput) => Promise<{ id: string; changed: boolean }>

export type RunRecord = { startedAt: string; finishedAt: string; added: number; updated: number; error: string | null }

/** Persistence one source needs; implemented over Supabase (`sources`, `source_runs`) in `src/inngest/functions.ts`. */
export interface SourceRepo<C> {
  getCursor(): Promise<C | null>
  setCursor(cursor: C): Promise<void>
  /** external_ids already stored for this source, to tell "added" from "updated". */
  knownExternalIds(): Promise<Set<string>>
  recordRun(run: RunRecord): Promise<void>
}

/**
 * How a sync runs its units of work. Inngest passes `step.run` / `step.sleep` so every page is its own
 * retryable step (and no single request outlives the route's maxDuration); scripts and tests run inline.
 * Code outside `run` is replayed by Inngest, so it must not fetch, write or read the clock.
 */
export type StepRunner = {
  run<T>(id: string, fn: () => Promise<T>): Promise<T>
  sleep(id: string, ms: number): Promise<void>
}

export const inlineRunner: StepRunner = {
  run: (_id, fn) => fn(),
  sleep: (_id, ms) => new Promise((r) => setTimeout(r, ms)),
}

export type SyncResult = { added: number; updated: number; skipped: number; remaining: number }

/** 'he' when Hebrew letters make up a real share of the letters (Hebrew docs quote many English UI names). */
export function detectLanguage(text: string): 'he' | 'en' {
  const he = text.match(/[א-ת]/g)?.length ?? 0
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0
  return he > 0 && he / (he + latin) >= 0.3 ? 'he' : 'en'
}

/** Stable, short, unique step id: a readable slug of `key` plus a hash of the whole key. */
export function stepId(prefix: string, key: string): string {
  const slug = key
    .replace(/[^\p{L}\p{N}.]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  // FNV-1a, enough to keep two keys with the same slug apart.
  let h = 0x811c9dc5
  for (const ch of key) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0
  return `${prefix}-${slug}-${h.toString(36)}`
}
