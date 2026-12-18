import { readdirSync, readFileSync } from 'node:fs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'
import { GUIDES_DIR, guideMarkdownToBody, isGuideFile, loadGuides, parseGuide } from './guides'

const SAMPLE = `---
title: Printing: troubleshooting guide
area: printing
language: en
category: Printing
interface: web
---

# Printing: troubleshooting guide

> Compiled by AI. Items marked **Unverified** could not be confirmed.

## Common problems

### 1. Document prints blank
**Symptoms:** the PDF is empty.
**Check and fix:**
1. Open *Print Forms* and check the design.
**Sources:**
- [Setting Up Email (SOP)](https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)
- <https://prioritysoftware.github.io/sdk/Send-Mail>
`

describe('parseGuide', () => {
  const k = parseGuide('printing.en.md', SAMPLE)

  test('metadata: sop, community, source key guides, language from file name', () => {
    expect(k).toMatchObject({
      sourceKey: 'guides',
      externalId: 'printing.en',
      sourceUrl: null,
      title: 'Printing: troubleshooting guide',
      language: 'en',
      docType: 'sop',
      trustTier: 'community',
      interface: 'web',
      category: 'Printing',
      priorityVersions: [],
      publishedAt: null,
      updatedAt: null,
    })
  })

  test('keeps headings, drops front matter and emphasis, keeps citation URLs', () => {
    expect(k.body).not.toMatch(/^---/m)
    expect(k.body).toMatch(/^# Printing: troubleshooting guide$/m)
    expect(k.body).toMatch(/^### 1\. Document prints blank$/m)
    expect(k.body).toContain('Symptoms: the PDF is empty.')
    expect(k.body).not.toContain('**')
    expect(k.body).toContain('- Setting Up Email (SOP) (https://cdn.priority-software.com/docs/SOP_Setup_Email_22_1_E.html)')
    expect(k.body).toContain('- https://prioritysoftware.github.io/sdk/Send-Mail')
  })

  test('Hebrew file: language from file name; unknown interface falls back to any', () => {
    const he = parseGuide('email.he.md', '---\ntitle: מדריך דואר\ninterface: mobile\ncategory: Email\n---\n# מדריך דואר\n\nטקסט')
    expect(he).toMatchObject({ language: 'he', externalId: 'email.he', interface: 'any', title: 'מדריך דואר', category: 'Email' })
  })

  test('title falls back to the first heading, then the area; CRLF is handled', () => {
    expect(parseGuide('reports.en.md', '# Reports guide\r\n\r\nBody').title).toBe('Reports guide')
    expect(parseGuide('rest-odata.en.md', 'no heading').title).toBe('rest-odata')
  })

  test('rejects badly named files', () => {
    expect(() => parseGuide('printing.md', SAMPLE)).toThrow(/<area>\.<en\|he>\.md/)
    expect(isGuideFile('README.md')).toBe(false)
    expect(isGuideFile('error-messages.he.md')).toBe(true)
    expect(isGuideFile('Printing.EN.md')).toBe(false)
  })
})

test('guideMarkdownToBody: link text equal to the URL is not repeated', () => {
  expect(guideMarkdownToBody('See [https://a.example/x](https://a.example/x).')).toBe('See https://a.example/x.')
})

test('loadGuides reads only guide files, sorted', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'guides-'))
  await writeFile(path.join(dir, 'b.en.md'), '# B')
  await writeFile(path.join(dir, 'a.he.md'), '# A')
  await writeFile(path.join(dir, 'README.md'), '# not a guide')
  const guides = await loadGuides(dir)
  expect(guides.map((g) => g.externalId)).toEqual(['a.he', 'b.en'])
})

// ---------------- content checks over the shipped guides ----------------

const files = readdirSync(GUIDES_DIR).filter(isGuideFile).sort()

describe.each(files)('guide %s', (file) => {
  const raw = readFileSync(path.join(GUIDES_DIR, file), 'utf8')
  const g = parseGuide(file, raw)
  const he = g.language === 'he'

  test('front matter: title, category, matching language', () => {
    expect(raw.startsWith('---\n')).toBe(true)
    expect(raw).toMatch(new RegExp(`^language: ${g.language}$`, 'm'))
    expect(g.category).toBeTruthy()
    expect(g.title.length).toBeGreaterThan(5)
  })

  test('has the required sections', () => {
    const sections = he
      ? ['## מה זה התחום הזה', '## מונחי מפתח', '## בעיות נפוצות', '## מה לשאול את הלקוח', '## מתי להסלים', '## מקורות']
      : ['## What this area is', '## Key terms', '## Common problems', '## What to ask the customer', '## When to escalate', '## Sources']
    for (const s of sections) expect(raw).toContain(s)
  })

  test('5–12 problems, each citing an https source or explicitly marked unverified', () => {
    const problems = raw
      .split(/^### /m)
      .slice(1)
      .map((p) => p.split(/^## /m)[0])
    expect(problems.length).toBeGreaterThanOrEqual(5)
    expect(problems.length).toBeLessThanOrEqual(12)
    for (const p of problems) {
      expect(p, `problem "${p.split('\n')[0]}"`).toMatch(/\]\(https:\/\/[^)\s]+\)|Unverified|לא מאומת/)
    }
  })
})

test('every Hebrew guide has an English counterpart with the same category', () => {
  for (const f of files.filter((x) => x.endsWith('.he.md'))) {
    const en = f.replace(/\.he\.md$/, '.en.md')
    expect(files).toContain(en)
    const read = (x: string) => parseGuide(x, readFileSync(path.join(GUIDES_DIR, x), 'utf8')).category
    expect(read(f)).toBe(read(en))
  }
})
