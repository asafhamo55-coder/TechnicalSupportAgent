/** Where to send the user after sign-in: only same-site paths under a known locale. */
export function safeNextPath(next: string | null | undefined, fallback = '/he'): string {
  return next && /^\/(he|en)(\/[\w\-/]*)?$/.test(next) ? next : fallback
}

/** The sign-in page for an expired session, coming back to `path` afterwards. */
export function loginHref(locale: string, path: string | null | undefined): string {
  const home = `/${locale === 'en' ? 'en' : 'he'}`
  const back = path && !/\/login\/?$/.test(path) ? path : null
  return `${home}/login?next=${encodeURIComponent(safeNextPath(back, home))}`
}
