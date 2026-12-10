import { timingSafeEqual } from 'node:crypto'

const MIN_SECRET_LENGTH = 32

/** Constant-time check of the secret path segment in the connector URL. */
export function isValidMcpKey(key: string, secret: string | undefined = process.env.MCP_SECRET): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH) return false
  const a = Buffer.from(key)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}
