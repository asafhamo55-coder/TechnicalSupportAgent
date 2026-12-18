import { NotSignedInError } from './session'

/**
 * Single-user gate: only the email in ALLOWED_EMAIL may sign in.
 * Comparison is case-insensitive and ignores surrounding whitespace.
 * An empty or missing allowed email denies everyone.
 */
export function isAllowedEmail(
  email: string | null | undefined,
  allowed: string | undefined = process.env.ALLOWED_EMAIL,
): boolean {
  const want = allowed?.trim().toLowerCase()
  const got = email?.trim().toLowerCase()
  if (!want || !got) return false
  return want === got
}

/** The signed-in user's id, only when it is the single allowed user; throws otherwise. */
export function requireAllowedUser(
  user: { id: string; email?: string | null } | null,
  allowed: string | undefined = process.env.ALLOWED_EMAIL,
): string {
  if (!user) throw new NotSignedInError()
  if (!isAllowedEmail(user.email, allowed)) throw new Error('Not allowed')
  return user.id
}
