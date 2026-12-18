import { describe, expect, test } from 'vitest'
import { decodeEntities, extractElement, htmlToText, jsonLdValue, metaContent } from './html'
import { detectLanguage, stepId } from './common'

describe('html helpers', () => {
  test('decodes named and numeric entities', () => {
    expect(decodeEntities('a &amp; b &quot;c&quot; &#8362; &#x5D0; &nbsp;x &unknown;')).toBe('a & b "c" ₪ א  x &unknown;')
  })

  test('extractElement balances nested tags and can start from an attribute match', () => {
    const html = '<div a="1"><div data-x="post"><div>in<div>deep</div></div>tail</div><div>after</div></div>'
    expect(extractElement(html, /data-x="post"/)).toBe('<div>in<div>deep</div></div>tail')
    expect(extractElement(html, /<article\b/)).toBeNull()
  })

  test('htmlToText keeps headings, lists and paragraphs; drops scripts, nav and footer', () => {
    const text = htmlToText(
      '<nav>menu</nav><h2 class="x">Setup &amp; use</h2><p>One<br>Two</p><ul><li>A</li><li><em>B</em></li></ul><script>var x</script><footer>f</footer>',
    )
    expect(text).toBe('## Setup & use\n\nOne\nTwo\n\n- A\n\n- B')
  })

  test('meta and JSON-LD values', () => {
    const html = '<meta content="T" property="og:title"><meta name="description" content="D &amp; E"><script>{"dateModified":"2026-12-03"}</script>'
    expect(metaContent(html, 'og:title')).toBe('T')
    expect(metaContent(html, 'description')).toBe('D & E')
    expect(metaContent(html, 'og:url')).toBeNull()
    expect(jsonLdValue(html, 'dateModified')).toBe('2026-12-03')
  })
})

describe('common', () => {
  test('detectLanguage: Hebrew text with English UI names is Hebrew', () => {
    expect(detectLanguage('במסך Sales Orders מריצים את התוכנית Open Order')).toBe('he')
    expect(detectLanguage('Open the Sales Orders form (ORDERS) and run the program.')).toBe('en')
    expect(detectLanguage('12345')).toBe('en')
  })

  test('stepId is stable, readable and keeps distinct keys apart', () => {
    expect(stepId('page', 'https://a.com/x')).toBe(stepId('page', 'https://a.com/x'))
    expect(stepId('page', 'https://a.com/x')).toMatch(/^page-https-a.com-x-[0-9a-z]+$/)
    expect(stepId('p', 'a/b')).not.toBe(stepId('p', 'a?b'))
  })
})
