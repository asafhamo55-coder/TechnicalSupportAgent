import { describe, expect, test } from 'vitest'
import { decodeEntities, detectLanguage, extractPriorityVersions, htmlToText, scrubCommunity, titleFrom } from './community-common'

describe('htmlToText', () => {
  test('keeps code blocks verbatim, inline code, lists, quotes; drops tags and links', () => {
    const html = [
      '<p>Use <code>$since</code> with the <a href="https://x.y/z">REST API</a>.</p>',
      '<pre><code>const a = 1 &lt; 2;\n\n// keep\n</code></pre>',
      '<ul><li>one</li><li>two</li></ul>',
      '<blockquote>\n  <p>Release notes\n  line two</p>\n</blockquote>',
    ].join('\n')
    const t = htmlToText(html)
    expect(t).toContain('Use `$since` with the REST API.')
    expect(t).toContain('```\nconst a = 1 < 2;\n\n// keep\n```')
    expect(t).toContain('- one\n- two')
    expect(t).toContain('> Release notes\n> line two')
    expect(t).not.toMatch(/<[a-z]/i)
  })

  test('decodes entities', () => {
    expect(decodeEntities('Can&#39;t &quot;x&quot; &amp; &#x5D0;')).toBe('Can\'t "x" & א')
  })
})

describe('detectLanguage', () => {
  test('Hebrew text is he, English with a quoted Hebrew error stays en', () => {
    expect(detectLanguage('איך מגדירים שרת דואר בפריוריטי?')).toBe('he')
    expect(
      detectLanguage('I did all configuration as I read on the SDK portal and still get "מסך DOCUMENTS_p אינו מוכן" from the REST API call'),
    ).toBe('en')
  })
})

test('extractPriorityVersions', () => {
  expect(extractPriorityVersions('In Priority version 20.0 ... Since version 20.1, and v21.1; גרסה 23.0; port 8080.5')).toEqual([
    '20.0',
    '20.1',
    '21.1',
    '23.0',
  ])
})

describe('scrubCommunity', () => {
  test('masks emails, phones (also Hebrew "ל-052…"), mentions and profile links', () => {
    const s = scrubCommunity(
      'mail me at dan@example.com or ל-052-1234567, ask @moshe_k, see https://stackoverflow.com/users/123/dan and https://t.me/someuser1',
    )
    expect(s).toContain('[email]')
    expect(s).toContain('[phone]')
    expect(s).toContain('@user')
    expect(s).not.toMatch(/moshe|dan@|users\/123|someuser1/)
  })

  test('keeps error codes, versions and the group link; drops a trailing sign-off name', () => {
    const s = scrubCommunity('Error 535 5.7.3 on 23.1, see https://t.me/PrioritySoftware/1001\n\nThanks,\nDaniel')
    expect(s).toContain('535 5.7.3')
    expect(s).toContain('https://t.me/PrioritySoftware/1001')
    expect(s).not.toContain('Daniel')
  })
})

test('titleFrom cuts long first lines at a word', () => {
  expect(titleFrom('short line\nsecond')).toBe('short line')
  const t = titleFrom('word '.repeat(40), 50)
  expect(t.length).toBeLessThanOrEqual(51)
  expect(t.endsWith('…')).toBe(true)
})
