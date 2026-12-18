/**
 * An expired or missing session inside a server action. Actions return `{ signedOut: true }` instead
 * of throwing, so the page shows "Your sign-in expired — sign in again" rather than crashing.
 */
export class NotSignedInError extends Error {
  constructor() {
    super('Not signed in')
    this.name = 'NotSignedInError'
  }
}

export type SignedOut = { signedOut: true }
export const SIGNED_OUT: SignedOut = { signedOut: true }

export function isNotSignedInError(e: unknown): boolean {
  return e instanceof NotSignedInError || (e instanceof Error && e.message === 'Not signed in')
}

export function isSignedOut(value: unknown): value is SignedOut {
  return typeof value === 'object' && value !== null && (value as { signedOut?: unknown }).signedOut === true
}

/** Runs `fn`; an expired session becomes SIGNED_OUT, anything else is rethrown (redirects included). */
export async function orSignedOut<T>(fn: () => Promise<T>): Promise<T | SignedOut> {
  try {
    return await fn()
  } catch (e) {
    if (isNotSignedInError(e)) return SIGNED_OUT
    throw e
  }
}
