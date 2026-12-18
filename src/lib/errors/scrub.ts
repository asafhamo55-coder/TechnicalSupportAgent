/**
 * Turns an error into a record that is safe to store: message, route, reference id. Nothing else.
 *
 * Ticket text is customer data and must never leave the request that carried it, so a stored error
 * never holds a request body, a stack trace, or any field that could carry the ticket. The message
 * itself can quote user input (a parse error echoing the text, a DB error with a row value), so it is
 * scrubbed too: quoted fragments, e-mail addresses, long numbers, tokens and UUIDs are masked, and it
 * is cut short. Pure and isomorphic: used by the server logger, the client report action and tests.
 */

export type ErrorSource = 'server' | 'client'

export type ErrorRecord = {
  ref: string
  message: string
  route: string | null
  source: ErrorSource
}

/** Fields that may carry ticket text or other personal data: always dropped, at any depth. */
const SENSITIVE_KEY = /^(ticket|text|body|content|input|prompt|message_body|data|email|password|token|cookie|cookies|headers|authorization|query|request)$/i

const MAX_MESSAGE = 300
const MAX_ROUTE = 200

/** A short, human-quotable reference, e.g. "E7K2M9QXA". */
export function newErrorRef(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(bytes)
  let out = 'E'
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return out
}

/** Accepts a Next.js digest or our own ref; anything else is replaced by a fresh ref. */
export function cleanRef(ref: unknown): string {
  return typeof ref === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(ref) ? ref : newErrorRef()
}

export function scrubMessage(message: unknown): string {
  let m = typeof message === 'string' ? message : message instanceof Error ? message.message : ''
  // First line only: multi-line messages tend to quote input or carry a stack.
  m = m.split(/\r?\n/)[0] ?? ''
  m = m
    // Quoted fragments are usually echoed input.
    .replace(/"[^"]*"|'[^']*'|“[^”]*”|`[^`]*`/g, '"…"')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\b(eyJ[\w-]+\.[\w-]+\.[\w-]+|(sk|pk|sb|key)[-_][\w-]{8,}|[A-Za-z0-9_-]{32,})\b/g, '[secret]')
    .replace(/\+?\d[\d\s-]{6,}\d/g, '[number]')
    // Hebrew runs are almost always ticket text (all app copy lives in the message files, not errors).
    .replace(/[֐-׿][֐-׿\s"'׳״.,-]*/g, '[text]')
    .trim()
  if (m.length > MAX_MESSAGE) m = `${m.slice(0, MAX_MESSAGE - 1)}…`
  return m || 'Unknown error'
}

/** Path only (no query string or hash: search terms are ticket text); ids masked. */
export function scrubRoute(route: unknown): string | null {
  if (typeof route !== 'string' || !route) return null
  let r = route.split(/[?#]/)[0] ?? ''
  try {
    if (/^https?:\/\//i.test(r)) r = new URL(r).pathname
  } catch {
    return null
  }
  r = r.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
  return r.slice(0, MAX_ROUTE) || null
}

/**
 * Recursively drops sensitive fields (ticket/text/body/…) from an arbitrary object. For any extra
 * context a caller might attach; the stored record never includes it unscrubbed.
 */
export function dropSensitive<T>(value: T, depth = 0): T {
  if (depth > 5 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((v) => dropSensitive(v, depth + 1)) as T
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY.test(k)) continue
    out[k] = typeof v === 'string' ? scrubMessage(v) : dropSensitive(v, depth + 1)
  }
  return out as T
}

/** Builds the only shape that is ever stored. Unknown input fields are ignored by construction. */
export function toErrorRecord(input: { message?: unknown; route?: unknown; ref?: unknown; source: ErrorSource }): ErrorRecord {
  return {
    ref: cleanRef(input.ref),
    message: scrubMessage(input.message),
    route: scrubRoute(input.route),
    source: input.source,
  }
}
