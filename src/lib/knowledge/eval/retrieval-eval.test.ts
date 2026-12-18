import { expect, test } from 'vitest'
import { extractErrorCodes } from '../codes'
import { fuseResults, RELEVANCE_FLOOR, type RelevanceFloor } from '../fuse'
import { buildSearchQuery, type QueryTerm } from '../query'
import { words } from '../terms'
import { EVAL_DOCS, EVAL_NOW, EVAL_TICKETS } from './fixtures'
import { buildIndex, legacyKeyword, termsKeyword } from './keyword-sim'

/**
 * Offline retrieval evaluation in keyword-only mode (what users get when Voyage is rate-limited), with
 * the related-knowledge panel's 3 items. Precision first: an unrelated item is worse than none.
 *  - before:          raw ticket -> 0002 keyword function; codes as exact hits; old fusion (previous search.ts)
 *  - query only:      buildSearchQuery -> 0002 keyword function, new fusion (before migration 0003 is applied)
 *  - after, no floor: buildSearchQuery -> 0003 match_chunks_terms, phrase hits, recency
 *  - after:           the same with the relevance floor and the evidence query (specific concepts only), as
 *                     search.ts runs it
 * Real tickets (anonymised, tickets/) must show no item outside their expected list.
 * Metrics over answerable tickets: hit@1, hit@3, MRR, precision@3 (share of shown items that are expected),
 * empty (share with no result). Over unanswerable tickets: empty (should be all).
 * Run with `pnpm vitest run retrieval` to see the tables.
 */
const index = buildIndex(EVAL_DOCS)
const K = 3

type Pipeline = (ticket: string) => string[]

// The fusion settings before this change.
const LEGACY_FUSION = { rrfK: 60, tierBoost: { verified: 1.5, official: 1.2, vendor: 1.1, community: 1.0 } }

const before: Pipeline = (ticket) => {
  const codes = extractErrorCodes(ticket)
  const keyword = legacyKeyword(index, ticket)
  const exact = codes.length > 0 ? legacyKeyword(index, codes.map((c) => `"${c}"`).join(' ')) : []
  // Legacy hits carry no dates, so no recency factor applies.
  return fuseResults([], keyword, { k: K, exact, ...LEGACY_FUSION }).map((h) => h.itemId)
}

const quoted = (texts: string[]) => texts.map((t) => `"${t}"`).join(' ')

const queryOnly: Pipeline = (ticket) => {
  const q = buildSearchQuery(ticket)
  const keyword = legacyKeyword(index, q.websearch)
  const exact = q.codes.length > 0 ? legacyKeyword(index, quoted(q.codes)) : []
  const phrase = q.phrases.length > 0 ? legacyKeyword(index, quoted(q.phrases)) : []
  return fuseResults([], keyword, { k: K, exact, phrase, now: EVAL_NOW, floor: RELEVANCE_FLOOR }).map((h) => h.itemId)
}

const asTerms = (texts: string[]): QueryTerm[] =>
  texts.map((t, i) => ({ text: words(t).join(' '), group: i, weight: 1, kind: 'phrase' }))

const afterWith =
  (floor: RelevanceFloor | undefined, withEvidence = true): Pipeline =>
  (ticket) => {
    const q = buildSearchQuery(ticket)
    const keyword = termsKeyword(index, q.terms)
    const exact = termsKeyword(index, asTerms(q.codes))
    const phrase = termsKeyword(index, asTerms(q.phrases))
    const evidence = withEvidence ? termsKeyword(index, q.evidence, 200) : undefined
    return fuseResults([], keyword, { k: K, exact, phrase, now: EVAL_NOW, floor, evidence }).map((h) => h.itemId)
  }
const after = afterWith(RELEVANCE_FLOOR)

function evaluate(pipeline: Pipeline) {
  const rows = EVAL_TICKETS.map((t) => {
    const ids = pipeline(t.text)
    const rank = ids.findIndex((id) => t.expected.includes(id)) + 1
    return { ticket: t, ids, rank, relevant: ids.filter((id) => t.expected.includes(id)).length }
  })
  const answerable = rows.filter((r) => r.ticket.expected.length > 0)
  const unanswerable = rows.filter((r) => r.ticket.expected.length === 0)
  const n = answerable.length
  const shown = answerable.reduce((s, r) => s + r.ids.length, 0)
  return {
    rows,
    hit1: answerable.filter((r) => r.rank === 1).length / n,
    hit3: answerable.filter((r) => r.rank >= 1 && r.rank <= 3).length / n,
    mrr: answerable.reduce((s, r) => s + (r.rank > 0 ? 1 / r.rank : 0), 0) / n,
    precision3: shown === 0 ? 1 : answerable.reduce((s, r) => s + r.relevant, 0) / shown,
    emptyAnswerable: answerable.filter((r) => r.ids.length === 0).length / n,
    emptyUnanswerable: unanswerable.filter((r) => r.ids.length === 0).length / Math.max(unanswerable.length, 1),
  }
}

test('keyword-only retrieval: before vs after (offline fixture corpus)', () => {
  const results = {
    before: evaluate(before),
    'query only': evaluate(queryOnly),
    'after, no floor': evaluate(afterWith(undefined)),
    after: evaluate(after),
  }
  const pct = (x: number) => `${Math.round(x * 100)}%`
  console.table(
    Object.fromEntries(
      Object.entries(results).map(([name, r]) => [
        name,
        {
          'hit@1': pct(r.hit1),
          'hit@3': pct(r.hit3),
          MRR: r.mrr.toFixed(2),
          'precision@3': pct(r.precision3),
          'empty (answerable)': pct(r.emptyAnswerable),
          'empty (no answer)': pct(r.emptyUnanswerable),
        },
      ]),
    ),
  )
  console.table(
    EVAL_TICKETS.map((t, i) => ({
      ticket: t.name,
      before: results.before.rows[i].ids.join(', ') || '-',
      after: results.after.rows[i].ids.join(', ') || '-',
    })),
  )

  const a = results.after
  expect(a.hit3).toBeGreaterThan(results.before.hit3)
  expect(a.mrr).toBeGreaterThan(results.before.mrr)
  expect(a.precision3).toBeGreaterThan(results.before.precision3)
  expect(a.hit3).toBeGreaterThanOrEqual(0.9)
  expect(a.precision3).toBeGreaterThanOrEqual(0.75)
  expect(a.emptyUnanswerable).toBe(1)
  // Scores ~20 tickets over the whole fixture corpus twice; slow when the full suite runs in parallel.
}, 30_000)

test('real tickets: no unrelated item in the top 3', () => {
  const real = EVAL_TICKETS.filter((t) => t.real)
  const rows = real.map((t) => ({ ticket: t.name, shown: after(t.text) }))
  console.table(rows.map((r) => ({ ticket: r.ticket, shown: r.shown.join(', ') || '-' })))
  real.forEach((t, i) => {
    expect(rows[i].shown.length).toBeLessThanOrEqual(K)
    expect(rows[i].shown.filter((id) => !t.expected.includes(id)), t.name).toEqual([])
  })
  // The design-privileges and Web macro tickets have their guides in the corpus: they must be found.
  for (const prefix of ['20 ', '25 ']) {
    const i = real.findIndex((t) => t.name.startsWith(prefix))
    expect(rows[i].shown.length, real[i].name).toBeGreaterThan(0)
  }
})

test('the Hebrew design-privileges ticket shows only the privileges guides', () => {
  const ticket = EVAL_TICKETS.find((t) => t.name.startsWith('20 '))!
  const ids = after(ticket.text)
  expect(ids.length).toBeGreaterThan(0)
  expect(ids.every((id) => ticket.expected.includes(id))).toBe(true)
})

test('an exact error code still ranks its article first after the new weighting', () => {
  expect(after('error 80040e14')[0]).toBe('odbc-80040e14')
  expect(after('שגיאה 535 5.7.3 בשליחת חשבוניות')[0]).toBe('verified-smtp-oauth')
})
