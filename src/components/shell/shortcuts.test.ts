import { describe, expect, test } from 'vitest'
import { createShortcutMatcher, isTypingTarget, type KeyLike } from './shortcuts'

const body = () => document.body
const key = (k: string, extra: Partial<KeyLike> = {}): KeyLike => {
  const code = /^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : k === '/' || k === '?' ? 'Slash' : undefined
  return { key: k, code, target: body(), shiftKey: k === '?', ...extra }
}

function el(html: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.appendChild(host)
  return host.firstElementChild as HTMLElement
}

describe('isTypingTarget', () => {
  test('fields are typing targets', () => {
    expect(isTypingTarget(el('<input>'))).toBe(true)
    expect(isTypingTarget(el('<input type="search">'))).toBe(true)
    expect(isTypingTarget(el('<input type="email">'))).toBe(true)
    expect(isTypingTarget(el('<textarea></textarea>'))).toBe(true)
    expect(isTypingTarget(el('<select><option>a</option></select>'))).toBe(true)
    expect(isTypingTarget(el('<div contenteditable="true"></div>'))).toBe(true)
    expect(isTypingTarget(el('<div role="combobox"></div>'))).toBe(true)
  })
  test('buttons, links, checkboxes and the page are not', () => {
    expect(isTypingTarget(el('<button>x</button>'))).toBe(false)
    expect(isTypingTarget(el('<a href="#">x</a>'))).toBe(false)
    expect(isTypingTarget(el('<input type="checkbox">'))).toBe(false)
    expect(isTypingTarget(document.body)).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget(window)).toBe(false)
  })
})

describe('shortcut matcher', () => {
  test('single keys', () => {
    const m = createShortcutMatcher()
    expect(m.match(key('n'))).toBe('newTicket')
    expect(m.match(key('/'))).toBe('focusSearch')
    expect(m.match(key('?'))).toBe('help')
    expect(m.match(key('x'))).toBeNull()
  })

  test('Ctrl/⌘ K opens the palette, even from a field', () => {
    const m = createShortcutMatcher()
    expect(m.match(key('k', { metaKey: true }))).toBe('palette')
    expect(m.match(key('k', { ctrlKey: true, target: el('<textarea></textarea>') }))).toBe('palette')
    expect(m.match(key('k', { ctrlKey: true, shiftKey: true }))).toBeNull()
  })

  test('never fires while typing in inputs and textareas', () => {
    const m = createShortcutMatcher()
    for (const target of [el('<input>'), el('<textarea></textarea>'), el('<div contenteditable="true"></div>')]) {
      expect(m.match(key('n', { target }))).toBeNull()
      expect(m.match(key('/', { target }))).toBeNull()
      expect(m.match(key('?', { target }))).toBeNull()
      expect(m.match(key('g', { target }))).toBeNull()
      expect(m.match(key('h', { target }))).toBeNull()
    }
  })

  test('a G typed in a field does not arm the G sequence', () => {
    const m = createShortcutMatcher()
    expect(m.match(key('g'))).toBeNull()
    expect(m.match(key('g', { target: el('<input>') }))).toBeNull()
    expect(m.pending()).toBe(false)
    expect(m.match(key('h'))).toBeNull()
  })

  test('ignores keys with modifiers, repeats and IME composition', () => {
    const m = createShortcutMatcher()
    expect(m.match(key('n', { ctrlKey: true }))).toBeNull()
    expect(m.match(key('n', { metaKey: true }))).toBeNull()
    expect(m.match(key('n', { altKey: true }))).toBeNull()
    expect(m.match(key('n', { shiftKey: true }))).toBeNull()
    expect(m.match(key('n', { repeat: true }))).toBeNull()
    expect(m.match(key('n', { isComposing: true }))).toBeNull()
  })

  test('G then H / C / K navigates', () => {
    const m = createShortcutMatcher()
    for (const [second, action] of [
      ['h', 'goHome'],
      ['c', 'goCases'],
      ['k', 'goKnowledge'],
    ] as const) {
      expect(m.match(key('g'))).toBeNull()
      expect(m.pending()).toBe(true)
      expect(m.match(key(second))).toBe(action)
      expect(m.pending()).toBe(false)
    }
  })

  test('G then an unrelated key cancels, and the second key does not double as N', () => {
    const m = createShortcutMatcher()
    m.match(key('g'))
    expect(m.match(key('n'))).toBeNull()
    expect(m.match(key('h'))).toBeNull()
  })

  test('the G sequence expires', () => {
    let t = 0
    const m = createShortcutMatcher({ now: () => t, sequenceMs: 1000 })
    m.match(key('g'))
    t = 1500
    expect(m.pending()).toBe(false)
    expect(m.match(key('h'))).toBeNull()
  })

  test('letters match by physical key, so the Hebrew layout works', () => {
    const m = createShortcutMatcher()
    // The N key types "מ" on the Hebrew layout; G types "ע", H types "י".
    expect(m.match({ key: 'מ', code: 'KeyN', target: body() })).toBe('newTicket')
    m.match({ key: 'ע', code: 'KeyG', target: body() })
    expect(m.match({ key: 'י', code: 'KeyH', target: body() })).toBe('goHome')
    // On the Hebrew layout the "/" key types "."; it still focuses search.
    expect(m.match({ key: '.', code: 'Slash', target: body() })).toBe('focusSearch')
  })
})
