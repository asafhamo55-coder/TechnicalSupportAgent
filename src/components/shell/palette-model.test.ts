import { describe, expect, test } from 'vitest'
import { filterItems, groupItems, normalize, parseRecent, pushRecent, recentItems, scoreItem, type PaletteItem } from './palette-model'

const he: PaletteItem[] = [
  { id: 'cmd:newTicket', label: 'פנייה חדשה', group: 'actions', keywords: 'יצירה חדש תקלה new ticket' },
  { id: 'cmd:home', label: 'דף הבית', group: 'goTo', keywords: 'ראשי home' },
  { id: 'cmd:cases', label: 'פניות', group: 'goTo', keywords: 'רשימה cases' },
  { id: 'cmd:knowledge', label: 'ידע', group: 'goTo', keywords: 'מקורות knowledge' },
  { id: 'cmd:theme', label: 'מעבר לתצוגה כהה', group: 'preferences', keywords: 'dark theme' },
]
const en: PaletteItem[] = [
  { id: 'cmd:newTicket', label: 'New ticket', group: 'actions', keywords: 'create case' },
  { id: 'cmd:home', label: 'Home', group: 'goTo' },
  { id: 'cmd:cases', label: 'Cases', group: 'goTo', keywords: 'tickets list' },
  { id: 'cmd:knowledge', label: 'Knowledge', group: 'goTo' },
  { id: 'cmd:account', label: 'Account', group: 'goTo', keywords: 'password' },
]
const ids = (items: PaletteItem[]) => items.map((i) => i.id)

describe('normalize', () => {
  test('folds case, accents, Hebrew points and final letters', () => {
    expect(normalize('  Café  ')).toBe('cafe')
    expect(normalize('שָׁלוֹם')).toBe('שלומ')
    expect(normalize('פניות!')).toBe('פניות')
  })
})

describe('filterItems', () => {
  test('an empty query keeps everything in order', () => {
    expect(filterItems(en, '')).toBe(en)
    expect(filterItems(en, '   ')).toBe(en)
  })

  test('word-prefix matches rank first, case-insensitively', () => {
    expect(ids(filterItems(en, 'ca'))).toEqual(['cmd:cases', 'cmd:newTicket'])
    expect(ids(filterItems(en, 'KNOW'))).toEqual(['cmd:knowledge'])
  })

  test('keywords match (synonyms and the other language)', () => {
    expect(ids(filterItems(en, 'password'))).toEqual(['cmd:account'])
    expect(ids(filterItems(he, 'home'))).toEqual(['cmd:home'])
    expect(ids(filterItems(he, 'dark'))).toEqual(['cmd:theme'])
  })

  test('Hebrew: prefix typing matches words that end in a final letter', () => {
    // "חדש" is a prefix of "חדשה"; "ידע" matches exactly.
    expect(ids(filterItems(he, 'חדש'))).toEqual(['cmd:newTicket'])
    expect(ids(filterItems(he, 'ידע'))).toEqual(['cmd:knowledge'])
    // Equal scores keep the original order.
    expect(ids(filterItems(he, 'פני'))).toEqual(['cmd:newTicket', 'cmd:cases'])
  })

  test('every word must match', () => {
    expect(ids(filterItems(en, 'new ticket'))).toEqual(['cmd:newTicket'])
    expect(filterItems(en, 'new zebra')).toEqual([])
  })

  test('no match is empty, not everything', () => {
    expect(filterItems(en, 'xyz')).toEqual([])
    expect(scoreItem({ label: 'Home' }, 'xyz')).toBe(0)
  })
})

test('groupItems keeps the given order and drops empty groups', () => {
  expect(groupItems(en, ['goTo', 'cases', 'actions']).map(([g, list]) => [g, list.length])).toEqual([
    ['goTo', 4],
    ['actions', 1],
  ])
})

describe('recent', () => {
  const a = { id: 'case:1', label: 'Printer', href: '/he/cases/1' }
  const b = { id: 'cmd:home', label: 'Home', href: '/he' }

  test('pushRecent puts the newest first, dedupes, and caps', () => {
    expect(pushRecent([a, b], b)).toEqual([b, a])
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `case:${i}`, label: `${i}`, href: `/he/cases/${i}` }))
    expect(pushRecent(many, a, 5)).toHaveLength(5)
  })

  test('parseRecent ignores malformed storage and unsafe links', () => {
    expect(parseRecent(null)).toEqual([])
    expect(parseRecent('not json')).toEqual([])
    expect(parseRecent('{"id":1}')).toEqual([])
    expect(
      parseRecent(
        JSON.stringify([a, { id: 'x', label: 'bad', href: 'javascript:alert(1)' }, { id: 'y', label: 'proto', href: '//evil.example' }, { id: 2 }]),
      ),
    ).toEqual([a])
  })

  test('recentItems relabels commands for the current language and re-points links to it', () => {
    const items = recentItems([b, a], en, 'en')
    expect(items.map((i) => [i.id, i.label, i.href ?? null, i.group])).toEqual([
      ['recent:cmd:home', 'Home', null, 'recent'],
      ['recent:case:1', 'Printer', '/en/cases/1', 'recent'],
    ])
    expect(recentItems([{ id: 'cmd:gone', label: 'Gone', href: '/he' }], en, 'en')).toEqual([])
  })
})
