/** The release the running app was built from: version, build date and short commit. */
export interface ReleaseInfo {
  version: string
  releasedAt: Date | null
  commit: string
}

// Next.js inlines next.config `env` values only where they are read by their literal name, so the default
// must name each one; reading them off `process.env` as an object gives undefined at runtime.
const BUILD_ENV = {
  NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION,
  NEXT_PUBLIC_APP_RELEASED_AT: process.env.NEXT_PUBLIC_APP_RELEASED_AT,
  NEXT_PUBLIC_APP_COMMIT: process.env.NEXT_PUBLIC_APP_COMMIT,
}

export function releaseInfo(env: Record<string, string | undefined> = BUILD_ENV): ReleaseInfo {
  const at = env.NEXT_PUBLIC_APP_RELEASED_AT ? new Date(env.NEXT_PUBLIC_APP_RELEASED_AT) : null
  return {
    version: env.NEXT_PUBLIC_APP_VERSION || '0.0.0',
    releasedAt: at && !Number.isNaN(at.getTime()) ? at : null,
    commit: env.NEXT_PUBLIC_APP_COMMIT || '',
  }
}

/** Day-first in both languages (17.12.2026), the way dates are written in Israel. */
export function formatReleaseDate(date: Date, locale: 'he' | 'en'): string {
  return new Intl.DateTimeFormat(locale === 'he' ? 'he-IL' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Jerusalem',
  })
    .format(date)
    .replace(/\//g, '.')
}
