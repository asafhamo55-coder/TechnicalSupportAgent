import { getLocale, getTranslations } from 'next-intl/server'
import { NotFoundView } from '@/components/shell/NotFoundView'

/**
 * Localised 404 inside the app shell: a missing case (notFound() in the case page) and any unknown
 * path under /he or /en (the catch-all route) land here.
 */
export default async function LocaleNotFound() {
  const locale = (await getLocale()) === 'en' ? 'en' : 'he'
  const t = await getTranslations({ locale, namespace: 'errors' })
  return (
    <NotFoundView
      locale={locale}
      labels={{ title: t('notFoundTitle'), body: t('notFoundBody'), home: t('backHome'), cases: t('goToCases') }}
    />
  )
}
