import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { isFiltered, type LibraryParams } from '@/lib/knowledge/library'
import type { LibraryFacets } from '@/lib/knowledge/library-load'
import { isKnownSource } from '@/lib/knowledge/overview'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Input } from '@/ui/components/Input'

const select =
  'min-h-11 w-full min-w-0 rounded-lg border border-input bg-surface px-3 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-44 sm:text-sm'

/**
 * The library's search box and filters: a GET form, so every search is a URL the server answers
 * (no client state), and the back button and shared links keep it. Paging restarts on each search.
 */
export function LibrarySearch({ locale, params, facets }: { locale: string; params: LibraryParams; facets: LibraryFacets | null }) {
  const t = useTranslations('library')
  const tSource = useTranslations('knowledge.source')
  const sourceName = (key: string, name: string) => (isKnownSource(key) ? tSource(`${key}.name`) : name)
  // A filter value from the URL stays selectable even when the facet list could not be loaded.
  const withCurrent = <T extends string>(values: T[], current: T | null) => (current && !values.includes(current) ? [...values, current] : values)

  return (
    <Card>
      <form action={`/${locale}/knowledge`} method="get" role="search" aria-label={t('searchLabel')} className="flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            name="q"
            type="search"
            defaultValue={params.q}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchLabel')}
            prefix={<Search aria-hidden />}
            className="min-h-11 min-w-0 flex-1"
            dir="auto"
            enterKeyHint="search"
            maxLength={200}
          />
          <Button type="submit" size="lg" className="sm:w-auto">
            {t('search')}
          </Button>
        </div>
        <fieldset className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <legend className="sr-only">{t('filters')}</legend>
          <select name="source" defaultValue={params.source ?? ''} aria-label={t('source')} className={select}>
            <option value="">{t('allSources')}</option>
            {withCurrent(facets?.sources.map((s) => s.key) ?? [], params.source).map((key) => {
              const s = facets?.sources.find((x) => x.key === key)
              return (
                <option key={key} value={key}>
                  {sourceName(key, s?.name ?? key)}
                  {s ? ` (${s.count})` : ''}
                </option>
              )
            })}
          </select>
          <select name="category" defaultValue={params.category ?? ''} aria-label={t('category')} className={select}>
            <option value="">{t('allCategories')}</option>
            {withCurrent(facets?.categories.map((c) => c.value) ?? [], params.category).map((value) => {
              const c = facets?.categories.find((x) => x.value === value)
              return (
                <option key={value} value={value}>
                  {value}
                  {c ? ` (${c.count})` : ''}
                </option>
              )
            })}
          </select>
          <select name="type" defaultValue={params.type ?? ''} aria-label={t('type')} className={select}>
            <option value="">{t('allTypes')}</option>
            {withCurrent(facets?.types.map((x) => x.value) ?? [], params.type).map((value) => (
              <option key={value} value={value}>
                {t(`docType.${value}`)}
              </option>
            ))}
          </select>
          <select name="language" defaultValue={params.language ?? ''} aria-label={t('language')} className={select}>
            <option value="">{t('allLanguages')}</option>
            {(['he', 'en'] as const).map((value) => (
              <option key={value} value={value}>
                {t(`languageName.${value}`)}
              </option>
            ))}
          </select>
          {isFiltered(params) ? (
            <Button asChild variant="ghost" size="lg">
              <a href={`/${locale}/knowledge`}>{t('clear')}</a>
            </Button>
          ) : null}
        </fieldset>
      </form>
    </Card>
  )
}
