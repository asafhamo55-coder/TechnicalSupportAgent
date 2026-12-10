import { defaultLocale, locales } from '@/i18n/dir'

/** Where an unauthenticated request must go, or null to let it through. */
export function loginRedirect(pathname: string, authenticated: boolean): string | null {
  if (authenticated) return null
  const [first, second] = pathname.split('/').filter(Boolean)
  const locale = first && (locales as string[]).includes(first) ? first : defaultLocale
  if (second === 'login') return null
  return `/${locale}/login`
}
