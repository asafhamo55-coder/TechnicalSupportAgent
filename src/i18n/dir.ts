export type Locale = 'he' | 'en'
export const locales: Locale[] = ['he', 'en']
export const defaultLocale: Locale = 'he'

export function dirFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'he' ? 'rtl' : 'ltr'
}

/** Path for the same page in another locale; keeps the query string. */
export function swapLocale(pathname: string, search: string, to: Locale): string {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length > 0 && (locales as string[]).includes(parts[0])) parts[0] = to
  else parts.unshift(to)
  return `/${parts.join('/')}${search}`
}
