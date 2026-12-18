/**
 * Global keyboard shortcuts, framework-free so they are unit testable.
 *
 *   Ctrl/⌘ K   search and commands (works everywhere, even in a text field)
 *   N          new ticket
 *   /          search (the list on this page, else the palette)
 *   G then H/C/K   go to Home / Cases / Knowledge
 *   ?          the shortcuts help
 *
 * Single keys never fire while the person is typing (inputs, textareas, selects, contenteditable),
 * with a modifier held (so browser and OS shortcuts keep working), or mid IME composition.
 * Letters are matched by physical key (`KeyboardEvent.code`), so they work with the Hebrew layout,
 * where the N key types "מ".
 */

export type ShortcutAction = 'palette' | 'newTicket' | 'focusSearch' | 'help' | 'goHome' | 'goCases' | 'goKnowledge'

/** The parts of a KeyboardEvent the matcher reads. */
export type KeyLike = {
  key: string
  code?: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  repeat?: boolean
  isComposing?: boolean
  target: EventTarget | null
}

/** How long after G the second key still counts. */
export const SEQUENCE_MS = 1500

const NON_TEXT_INPUTS = new Set(['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'image', 'range', 'color'])

/** True when keys typed now would go into a field (so single-key shortcuts must stay quiet). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).tagName !== 'string') return false
  const el = target as HTMLElement
  if (el.isContentEditable || el.getAttribute?.('contenteditable') === 'true') return true
  const tag = el.tagName.toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') return !NON_TEXT_INPUTS.has(((el as HTMLInputElement).type || 'text').toLowerCase())
  const role = el.getAttribute?.('role')
  return role === 'textbox' || role === 'combobox' || role === 'searchbox'
}

/** The latin letter of the physical key ("KeyN" → "n"), falling back to the typed character. */
function letterOf(e: KeyLike): string {
  if (e.code && /^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase()
  return e.key.length === 1 ? e.key.toLowerCase() : ''
}

const GO: Record<string, ShortcutAction> = { h: 'goHome', c: 'goCases', k: 'goKnowledge' }

export type ShortcutMatcher = {
  /** The action for this keydown, or null. Call once per keydown, in order. */
  match: (e: KeyLike) => ShortcutAction | null
  /** True while a G has been pressed and the second key is awaited. */
  pending: () => boolean
  reset: () => void
}

export function createShortcutMatcher({ now = () => Date.now(), sequenceMs = SEQUENCE_MS } = {}): ShortcutMatcher {
  let gAt: number | null = null
  const pending = () => gAt !== null && now() - gAt <= sequenceMs

  function match(e: KeyLike): ShortcutAction | null {
    if (e.isComposing) return null
    const letter = letterOf(e)

    // Ctrl/⌘ K: the one shortcut that also works inside fields (the palette is a field itself).
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && letter === 'k') {
      gAt = null
      return 'palette'
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return null
    if (isTypingTarget(e.target)) {
      gAt = null
      return null
    }
    if (e.repeat) return null

    if (pending()) {
      gAt = null
      return GO[letter] ?? null
    }
    gAt = null

    if (e.key === '?' || (e.shiftKey && e.code === 'Slash')) return 'help'
    if (e.shiftKey) return null
    if (e.key === '/' || e.code === 'Slash') return 'focusSearch'
    if (letter === 'n') return 'newTicket'
    if (letter === 'g') {
      gAt = now()
      return null
    }
    return null
  }

  return { match, pending, reset: () => (gAt = null) }
}
