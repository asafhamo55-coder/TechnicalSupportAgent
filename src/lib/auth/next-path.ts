/** Where to send the user after sign-in: only same-site paths under a known locale. */
export function safeNextPath(next: string | null): string {
  return next && /^\/(he|en)(\/[\w\-/]*)?$/.test(next) ? next : '/he'
}
