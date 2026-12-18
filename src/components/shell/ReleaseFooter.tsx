import { getTranslations } from 'next-intl/server'
import { formatReleaseDate, releaseInfo } from '@/lib/release'

/** A quiet line at the bottom of every page: which release this is and when it was built. */
export async function ReleaseFooter({ locale }: { locale: 'he' | 'en' }) {
  const t = await getTranslations({ locale, namespace: 'release' })
  const { version, releasedAt, commit } = releaseInfo()
  const date = releasedAt ? formatReleaseDate(releasedAt, locale) : ''
  return (
    <footer
      aria-label={t('aria', { version, date })}
      className="px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-2 text-center text-xs text-muted sm:px-6 md:pb-6 lg:px-8"
    >
      <bdi>
        {t('label')} {version}
        {date && ` · ${date}`}
        {commit && ` · ${commit}`}
      </bdi>
    </footer>
  )
}
