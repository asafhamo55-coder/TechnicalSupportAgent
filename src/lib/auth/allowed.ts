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
