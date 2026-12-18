import { describe, expect, test } from 'vitest'
import { inlineParts, parseArticle, placeImages, plainText, tableOfContents, TOC_MIN_ENTRIES } from './article'

const SOP = `# Mail › Mail Options

Open the form.
1. Go to System Management.
2. Open **Mail Options**.
  - Only for the Web interface.
[Screenshot 1]
## Sending
- Press Send.
[Screenshot 2]
## Checks
Text.
## Notes
More.`

describe('parseArticle', () => {
  test('headings, paragraphs, numbered steps, bullets and screenshot markers', () => {
    const blocks = parseArticle(SOP)
    expect(blocks.map((b) => b.kind)).toEqual(['heading', 'paragraph', 'list', 'image', 'heading', 'list', 'image', 'heading', 'paragraph', 'heading', 'paragraph'])
    expect(blocks[2]).toEqual({
      kind: 'list',
      ordered: true,
      items: [
        { text: 'Go to System Management.', depth: 0, n: 1 },
        { text: 'Open **Mail Options**.', depth: 0, n: 2 },
        { text: 'Only for the Web interface.', depth: 1 },
      ],
    })
    expect(blocks[3]).toEqual({ kind: 'image', n: 1 })
  })

  test('Hebrew markers place pictures too', () => {
    expect(parseArticle('שלב ראשון\n[צילום מסך 3]')).toEqual([
      { kind: 'paragraph', text: 'שלב ראשון' },
      { kind: 'image', n: 3 },
    ])
  })

  test('a marker inside a sentence stays text', () => {
    expect(parseArticle('See [Screenshot 1] below')).toEqual([{ kind: 'paragraph', text: 'See [Screenshot 1] below' }])
  })

  test('code fences are kept verbatim, markers inside them included', () => {
    expect(parseArticle('```\nSELECT 1\n[Screenshot 1]\n```')).toEqual([{ kind: 'code', text: 'SELECT 1\n[Screenshot 1]' }])
  })

  test('raw HTML is plain text, never markup', () => {
    const blocks = parseArticle('<img src=x onerror=alert(1)>')
    expect(blocks).toEqual([{ kind: 'paragraph', text: '<img src=x onerror=alert(1)>' }])
  })
})

describe('placeImages', () => {
  const images = [0, 1, 2].map((ord) => ({ ord, url: `u${ord}` }))

  test('marker N shows the picture with ord N-1; unreferenced pictures come after the text', () => {
    const { blocks, rest } = placeImages(parseArticle(SOP), images)
    const figures = blocks.filter((b) => b.kind === 'figure')
    expect(figures).toEqual([
      { kind: 'figure', n: 1, image: images[0] },
      { kind: 'figure', n: 2, image: images[1] },
    ])
    expect(rest).toEqual([images[2]])
  })

  test('a marker without a picture is dropped, and a picture is never shown twice', () => {
    const { blocks, rest } = placeImages(parseArticle('[Screenshot 9]\n[Screenshot 1]\n[Screenshot 1]'), [images[0]])
    expect(blocks).toEqual([{ kind: 'figure', n: 1, image: images[0] }])
    expect(rest).toEqual([])
  })

  test('no pictures: markers vanish, text stays', () => {
    const { blocks } = placeImages(parseArticle('Text\n[Screenshot 1]'), [])
    expect(blocks).toEqual([{ kind: 'paragraph', text: 'Text' }])
  })
})

test('table of contents skips the leading title heading', () => {
  const toc = tableOfContents(parseArticle(SOP))
  expect(toc.map((e) => e.text)).toEqual(['Sending', 'Checks', 'Notes'])
  expect(toc.length).toBeGreaterThanOrEqual(TOC_MIN_ENTRIES)
  expect(new Set(toc.map((e) => e.id)).size).toBe(3)
})

describe('inlineParts', () => {
  test('code, bold and http(s) links', () => {
    expect(inlineParts('Run `WINACTIV` in **Mail** per [docs](https://p.test/a).')).toEqual([
      { kind: 'text', text: 'Run ' },
      { kind: 'code', text: 'WINACTIV' },
      { kind: 'text', text: ' in ' },
      { kind: 'strong', text: 'Mail' },
      { kind: 'text', text: ' per ' },
      { kind: 'link', text: 'docs', href: 'https://p.test/a' },
      { kind: 'text', text: '.' },
    ])
  })

  test('a javascript: link is plain text', () => {
    expect(inlineParts('[x](javascript:alert(1))')).toEqual([{ kind: 'text', text: 'x' }, { kind: 'text', text: ')' }])
  })

  test('plainText is what the copy button copies', () => {
    expect(plainText('Open **Mail Options** (`MAILOPT`)')).toBe('Open Mail Options (MAILOPT)')
  })
})
