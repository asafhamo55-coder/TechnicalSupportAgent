import { describe, expect, test } from 'vitest'
import { highlightParts, isFiltered, libraryHref, parseLibraryParams, plainPreview } from './library'
import { summarizeFacets } from './library-load'

describe('parseLibraryParams', () => {
  test('empty URL: no search, no filters, page 1', () => {
    const p = parseLibraryParams({})
    expect(p).toEqual({ q: '', source: null, category: null, language: null, type: null, page: 1 })
    expect(isFiltered(p)).toBe(false)
  })

  test('keeps valid values, trims and collapses the search words', () => {
    const p = parseLibraryParams({ q: '  שגיאה   535 ', source: 'sop', category: 'Finance', language: 'he', type: 'sop', page: '3' })
    expect(p).toEqual({ q: 'שגיאה 535', source: 'sop', category: 'Finance', language: 'he', type: 'sop', page: 3 })
    expect(isFiltered(p)).toBe(true)
  })

  test('drops what it does not know instead of throwing', () => {
    const p = parseLibraryParams({ source: 'DROP TABLE;', language: 'fr', type: 'novel', page: '-2' })
    expect(p).toMatchObject({ source: null, language: null, type: null, page: 1 })
    expect(parseLibraryParams({ page: 'abc' }).page).toBe(1)
    expect(parseLibraryParams({ page: '0' }).page).toBe(1)
    expect(parseLibraryParams({ page: '99999' }).page).toBe(1)
  })

  test('takes the first of repeated params and caps lengths', () => {
    const p = parseLibraryParams({ q: ['a'.repeat(500), 'b'], category: 'x'.repeat(200) })
    expect(p.q).toHaveLength(200)
    expect(p.category).toHaveLength(80)
  })
})

describe('libraryHref', () => {
  const base = parseLibraryParams({ q: 'mail options', type: 'sop', page: '2' })

  test('round-trips through the URL', () => {
    const href = libraryHref('en', base)
    expect(href).toBe('/en/knowledge?q=mail+options&type=sop&page=2')
    const sp = Object.fromEntries(new URL(href, 'https://x').searchParams)
    expect(parseLibraryParams(sp)).toEqual(base)
  })

  test('overrides one value and leaves page 1 and empty values out', () => {
    expect(libraryHref('he', base, { page: 1 })).toBe('/he/knowledge?q=mail+options&type=sop')
    expect(libraryHref('he', parseLibraryParams({}))).toBe('/he/knowledge')
  })
})

describe('highlightParts', () => {
  test('marks the answering sentence inside its passage', () => {
    expect(highlightParts('Open Mail Options. Set the method. Save.', 'Set the method.')).toEqual([
      { text: 'Open Mail Options. ' },
      { text: 'Set the method.', mark: true },
      { text: ' Save.' },
    ])
  })

  test('no highlight, or one not in the passage: plain text', () => {
    expect(highlightParts('Plain.', undefined)).toEqual([{ text: 'Plain.' }])
    expect(highlightParts('Plain.', 'Other.')).toEqual([{ text: 'Plain.' }])
    expect(highlightParts('', 'x')).toEqual([])
  })
})

test('plainPreview drops headings, markers and markdown marks', () => {
  const body = '# Section\n\nOpen **Mail Options** and see [the guide](https://x.test).\n[Screenshot 1]\n- Save'
  expect(plainPreview(body)).toBe('Open Mail Options and see the guide. - Save')
  expect(plainPreview('word '.repeat(100), 20)).toMatch(/…$/)
})

test('summarizeFacets counts what the library holds, most common first', () => {
  const f = summarizeFacets(
    [
      { source_key: 'sop', category: 'Finance', doc_type: 'sop', language: 'he' },
      { source_key: 'sop', category: 'Finance', doc_type: 'sop', language: 'en' },
      { source_key: 'devportal', category: null, doc_type: 'dev_doc', language: 'en' },
    ],
    new Map([['sop', 'Priority SOPs']]),
  )
  expect(f.sources).toEqual([
    { key: 'sop', name: 'Priority SOPs', count: 2 },
    { key: 'devportal', name: 'devportal', count: 1 },
  ])
  expect(f.categories).toEqual([{ value: 'Finance', count: 2 }])
  expect(f.languages).toEqual([
    { value: 'en', count: 2 },
    { value: 'he', count: 1 },
  ])
})
