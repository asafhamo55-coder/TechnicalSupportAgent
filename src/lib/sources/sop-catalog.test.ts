import { describe, expect, test } from 'vitest'
import { activeSopEntries, SOP_CATALOG, type SopTopic } from './sop-catalog'

describe('SOP catalog', () => {
  test('official CDN URLs only, each listed once, no release notes', () => {
    const urls = SOP_CATALOG.map((e) => e.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const u of urls) expect(u).toMatch(/^https:\/\/cdn\.priority-software\.com\/docs\/[\w.\-]+\.(pdf|html)$/)
    expect(urls.some((u) => /Release_Notes/i.test(u))).toBe(false)
  })

  test('language follows the file name where the name says it', () => {
    for (const e of SOP_CATALOG) {
      const name = e.url.split('/').pop()!
      if (/(^|[_-])H([_.-]|$)/.test(name)) expect(e.language, name).toBe('he')
      if (/(^|[_-])E([_.-]|$)/.test(name)) expect(e.language, name).toBe('en')
    }
  })

  test('breadth: every module has at least one active document', () => {
    const topics: SopTopic[] = ['finance', 'sales', 'purchasing', 'inventory', 'production', 'crm', 'hr', 'bpm', 'printing', 'privileges', 'email', 'interfaces', 'tts', 'web', 'admin']
    const active = activeSopEntries()
    for (const t of topics) expect(active.some((e) => e.topic === t), t).toBe(true)
    expect(active.every((e) => e.format === 'pdf' && !e.superseded)).toBe(true)
  })

  test('a superseded edition always has a newer active one with the same topic and language', () => {
    const active = activeSopEntries()
    for (const e of SOP_CATALOG.filter((x) => x.superseded)) {
      expect(active.some((a) => a.topic === e.topic && a.language === e.language), e.url).toBe(true)
    }
  })
})
