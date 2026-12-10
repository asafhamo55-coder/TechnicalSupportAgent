import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }) => {
  // Single user in Israel; date-only values must not shift a day.
  const requested = await requestLocale
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale
  return { locale, timeZone: 'Asia/Jerusalem', messages: (await import(`../../messages/${locale}.json`)).default }
})
