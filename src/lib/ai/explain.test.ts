import { describe, expect, test } from 'vitest'
import { formatWalkthrough, formatWalkthroughStep, segmentTerms, sourceHost } from './explain'

const terms = [
  { term: 'BPM', meaning: 'Status flow' },
  { term: 'form', meaning: 'A Priority screen' },
  { term: 'private development', meaning: 'Custom code' },
  { term: 'development', meaning: 'Writing code' },
  { term: 'טופס', meaning: 'מסך ב-Priority' },
]

const marked = (text: string) =>
  segmentTerms(text, terms)
    .filter((s) => s.term)
    .map((s) => s.text)

describe('segmentTerms', () => {
  test('marks terms and keeps the text intact', () => {
    const text = 'The BPM blocks the form after the upgrade.'
    const segs = segmentTerms(text, terms)
    expect(segs.map((s) => s.text).join('')).toBe(text)
    expect(marked(text)).toEqual(['BPM', 'form'])
    expect(segs.find((s) => s.text === 'BPM')?.term?.meaning).toBe('Status flow')
  })

  test('only the first occurrence of each term is marked, case-insensitively', () => {
    expect(marked('Form one, form two, FORM three')).toEqual(['Form'])
  })

  test('never matches inside a longer Latin word', () => {
    expect(marked('Check the date format and the platform')).toEqual([])
  })

  test('the longer term wins over a term it contains', () => {
    expect(marked('This is private development, not standard development')).toEqual(['private development', 'development'])
  })

  test('Hebrew terms match with an attached prefix letter', () => {
    expect(marked('פתח את הטופס ובדוק')).toEqual(['טופס'])
  })

  test('regex characters in terms are safe', () => {
    expect(marked('Use C++ (or .NET)')).toEqual([])
    const segs = segmentTerms('Use C++ here', [{ term: 'C++', meaning: 'A language' }])
    expect(segs.map((s) => s.text).join('')).toBe('Use C++ here')
  })

  test('no terms or empty text', () => {
    expect(segmentTerms('plain', [])).toEqual([{ text: 'plain' }])
    expect(segmentTerms('', terms)).toEqual([])
  })
})

describe('walkthrough copy text', () => {
  const labels = { where: 'Where:', expect: 'You should see:' }

  test('one step: action, where, expect on their own lines', () => {
    expect(formatWalkthroughStep({ action: 'Open Mail Options', where: 'System > Mail', expect: 'The form opens' }, labels)).toBe(
      'Open Mail Options\nWhere: System > Mail\nYou should see: The form opens',
    )
    expect(formatWalkthroughStep({ action: 'Click Save' }, labels)).toBe('Click Save')
  })

  test('all steps are numbered with details indented', () => {
    expect(formatWalkthrough([{ action: 'A', where: 'W' }, { action: 'B', expect: 'E' }], labels)).toBe(
      '1. A\n   Where: W\n\n2. B\n   You should see: E',
    )
  })
})

test('sourceHost shows a clean host name', () => {
  expect(sourceHost('https://www.prioritysoftware.com/help')).toBe('prioritysoftware.com')
  expect(sourceHost('https://prioritysoftware.github.io/restapi/')).toBe('prioritysoftware.github.io')
  expect(sourceHost('not a url')).toBe('not a url')
})
