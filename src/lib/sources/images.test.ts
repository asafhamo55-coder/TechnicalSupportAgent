import { describe, expect, test } from 'vitest'
import { htmlToText } from './html'
import { IMAGE_MARKER, imageUrl, withImageMarkers } from './images'

const BASE = 'https://example.co.il/he/post/'
const text = (html: string) => htmlToText(withImageMarkers(html, BASE))

describe('withImageMarkers', () => {
  test('an image becomes an [image: alt — url] line in place, with a relative URL made absolute', () => {
    const t = text('<p>פותחים את המסך.</p><p><img src="../img/screen.png" alt="מסך חברות"></p><p>משנים את השדה.</p>')
    expect(t).toBe('פותחים את המסך.\n\n[image: מסך חברות — https://example.co.il/he/img/screen.png]\n\nמשנים את השדה.')
  })

  test('figure captions win over empty or generic alt text, and are not repeated as loose text', () => {
    const t = text('<figure><img src="/a.png" alt=""><figcaption>Print / Send Document</figcaption></figure>')
    expect(t).toBe('[image: Print / Send Document — https://example.co.il/a.png]')
    expect(text('<p><img src="/b.png" alt="לחץ להגדלה"></p>')).toBe('[image: https://example.co.il/b.png]')
  })

  test('lazy-loaded images use their real URL', () => {
    const t = text('<img src="data:image/gif;base64,R0lGOD" data-lazy-src="https://cdn.x.com/real.jpg" alt="Step 2">')
    expect(t).toBe('[image: Step 2 — https://cdn.x.com/real.jpg]')
  })

  test('icons, avatars, emoji, logos, pixels and data URIs are dropped', () => {
    for (const tag of [
      '<img src="https://secure.gravatar.com/avatar/x" class="avatar">',
      '<img src="https://s.w.org/images/core/emoji/15/72x72/1f600.png" class="emoji">',
      '<img src="/logo.png" class="custom-logo" alt="logo">',
      '<img src="/p.gif" width="1" height="1">',
      '<img src="data:image/png;base64,AAAA">',
      '<img src="https://resources.blogblog.com/img/icon18_edit_allbkg.gif">',
    ])
      expect(imageUrl(tag, BASE), tag).toBeNull()
    expect(text('<p>Text</p><img src="/logo.png" class="site-logo">')).toBe('Text')
  })

  test('the marker format can be parsed back', () => {
    expect(IMAGE_MARKER.exec('[image: מסך חברות — https://x.co/a.png]')?.slice(1)).toEqual(['מסך חברות', 'https://x.co/a.png'])
    expect(IMAGE_MARKER.exec('[image: https://x.co/a.png]')?.slice(1)).toEqual([undefined, 'https://x.co/a.png'])
    // Brackets inside alt text cannot break the marker.
    expect(text('<img src="/c.png" alt="[Tab] Settings">')).toBe('[image: Tab Settings — https://example.co.il/c.png]')
  })
})
