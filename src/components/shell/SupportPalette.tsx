'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { useRouter } from 'next/navigation'
import { useFormatter, useTranslations } from 'next-intl'
import {
  BookOpen,
  CornerDownLeft,
  ExternalLink,
  FilePlus2,
  FileText,
  History,
  House,
  Keyboard,
  Languages,
  ListChecks,
  Loader2,
  Moon,
  Search,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { swapLocale, type Locale } from '@/i18n/dir'
import { isSignedOut } from '@/lib/auth/session'
import { paletteSearchAction, type PaletteSearchResult } from '@/lib/palette/actions'
import { createDebouncedSearch, type SearchState } from '@/ui/lib/debounced-search'
import { useTheme } from '@/ui/lib/theme'
import { cn } from '@/ui/lib/cn'
import { Kbd, Keys } from './Kbd'
import { useReturnFocus } from './use-return-focus'
import {
  filterItems,
  groupItems,
  pushRecent,
  readRecent,
  recentItems,
  writeRecent,
  type PaletteGroup,
  type PaletteItem,
  type RecentItem,
} from './palette-model'

const GROUP_ORDER: PaletteGroup[] = ['recent', 'actions', 'goTo', 'cases', 'knowledge', 'preferences']
const SEARCH_MIN = 2

const ICONS: Record<string, LucideIcon> = {
  'cmd:newTicket': FilePlus2,
  'cmd:home': House,
  'cmd:cases': ListChecks,
  'cmd:knowledge': BookOpen,
  'cmd:account': UserRound,
  'cmd:locale': Languages,
  'cmd:shortcuts': Keyboard,
}

function iconFor(item: PaletteItem, dark: boolean): LucideIcon {
  const id = item.id.replace(/^recent:/, '')
  if (id === 'cmd:theme') return dark ? Sun : Moon
  if (ICONS[id]) return ICONS[id]
  if (item.group === 'recent') return History
  if (id.startsWith('kb:')) return BookOpen
  return FileText
}

/**
 * The command palette: actions, destinations, the owner's cases and knowledge titles, and
 * preferences, in one keyboard-first list (↑/↓, Enter, Esc). Hebrew and English, RTL-correct.
 */
export function SupportPalette({
  open,
  onOpenChange,
  locale,
  onShowHelp,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  locale: Locale
  onShowHelp: () => void
}) {
  const t = useTranslations('palette')
  const tStatus = useTranslations('caseView.status')
  const format = useFormatter()
  const router = useRouter()
  const { resolved, setTheme } = useTheme()
  const dark = resolved === 'dark'
  const [query, setQuery] = React.useState('')
  const [recent, setRecent] = React.useState<RecentItem[]>([])
  const [search, setSearch] = React.useState<SearchState<PaletteSearchResult>>({ status: 'idle' })
  const showHelpOnClose = React.useRef(false)
  // Focus goes back where it was. Opening the help from the palette waits for that, so closing the
  // help returns focus there too (not to the palette's removed input).
  const returnFocus = useReturnFocus(
    open,
    React.useCallback(() => {
      if (!showHelpOnClose.current) return
      showHelpOnClose.current = false
      setTimeout(onShowHelp, 0)
    }, [onShowHelp]),
  )

  const commands = React.useMemo<PaletteItem[]>(() => {
    const base = `/${locale}`
    return [
      { id: 'cmd:newTicket', label: t('cmd.newTicket'), keywords: t('keywords.newTicket'), group: 'actions', href: `${base}/cases/new`, shortcut: ['N'], remember: true },
      { id: 'cmd:home', label: t('cmd.home'), keywords: t('keywords.home'), group: 'goTo', href: base, shortcut: ['G', 'H'], remember: true },
      { id: 'cmd:cases', label: t('cmd.cases'), keywords: t('keywords.cases'), group: 'goTo', href: `${base}/cases`, shortcut: ['G', 'C'], remember: true },
      { id: 'cmd:knowledge', label: t('cmd.knowledge'), keywords: t('keywords.knowledge'), group: 'goTo', href: `${base}/knowledge`, shortcut: ['G', 'K'], remember: true },
      { id: 'cmd:account', label: t('cmd.account'), keywords: t('keywords.account'), group: 'goTo', href: `${base}/account`, remember: true },
      { id: 'cmd:locale', label: t('cmd.switchLocale'), keywords: t('keywords.switchLocale'), group: 'preferences' },
      { id: 'cmd:theme', label: dark ? t('cmd.toLight') : t('cmd.toDark'), keywords: t('keywords.theme'), group: 'preferences' },
      { id: 'cmd:shortcuts', label: t('cmd.shortcuts'), keywords: t('keywords.shortcuts'), group: 'preferences', shortcut: ['?'] },
    ]
  }, [t, locale, dark])

  // ── Server search (cases + knowledge titles), debounced; late answers to old queries are dropped.
  const searcher = React.useMemo(
    () =>
      createDebouncedSearch<PaletteSearchResult>({
        delayMs: 250,
        minLength: SEARCH_MIN,
        onState: setSearch,
        search: async (q) => {
          let res: Awaited<ReturnType<typeof paletteSearchAction>>
          try {
            res = await paletteSearchAction(q)
          } catch {
            throw new Error(t('searchFailed'))
          }
          if (isSignedOut(res)) throw new Error(t('signedOut'))
          // A failed case search (or any other failure) keeps its old meaning: the whole search failed.
          if (!res.ok || res.casesFailed) throw new Error(t('searchFailed'))
          return res
        },
      }),
    [t],
  )
  React.useEffect(() => {
    if (open) searcher.update(query)
    else searcher.cancel()
  }, [searcher, open, query])
  React.useEffect(() => () => searcher.cancel(), [searcher])

  React.useEffect(() => {
    if (open) setRecent(readRecent())
    else setQuery('')
  }, [open])

  const records = React.useMemo<PaletteItem[]>(() => {
    if (search.status !== 'ready') return []
    const dateOf = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short' })
    return [
      ...search.results.cases.map(
        (c): PaletteItem => ({
          id: `case:${c.id}`,
          label: c.title || t('untitled'),
          group: 'cases',
          href: `/${locale}/cases/${c.id}`,
          meta: `${tStatus(c.status)} · ${dateOf(c.createdAt)}`,
          remember: true,
        }),
      ),
      ...search.results.knowledge.map(
        (k): PaletteItem => ({
          id: `kb:${k.id}`,
          label: k.title,
          group: 'knowledge',
          ...(k.caseId
            ? { href: `/${locale}/cases/${k.caseId}` }
            : k.sourceUrl
              ? { href: k.sourceUrl, external: true }
              : { href: `/${locale}/knowledge` }),
          remember: true,
        }),
      ),
    ]
  }, [search, locale, t, tStatus, format])

  const trimmed = query.trim()
  const visible = trimmed
    ? [...filterItems(commands, trimmed), ...records]
    : [...recentItems(recent, commands, locale), ...commands]
  const groups = groupItems(visible, GROUP_ORDER)

  function choose(item: PaletteItem) {
    const id = item.id.replace(/^recent:/, '')
    const target = commands.find((c) => c.id === id) ?? item
    if (target.remember && target.href) {
      const next = pushRecent(recent, { id, label: target.label, href: target.href, ...(target.external ? { external: true } : {}) })
      setRecent(next)
      writeRecent(next)
    }
    if (id === 'cmd:shortcuts') showHelpOnClose.current = true
    onOpenChange(false)
    if (target.external && target.href) window.open(target.href, '_blank', 'noopener,noreferrer')
    else if (target.href) router.push(target.href)
    else if (id === 'cmd:theme') setTheme(dark ? 'light' : 'dark')
    else if (id === 'cmd:locale') {
      const other: Locale = locale === 'he' ? 'en' : 'he'
      window.location.assign(swapLocale(window.location.pathname, window.location.search, other))
    }
  }

  const status =
    search.status === 'loading'
      ? t('searching')
      : search.status === 'error'
        ? search.message
        : search.status === 'ready'
          ? search.results.knowledgeFailed
            ? t('knowledgeFailed')
            : visible.length === 0
              ? t('noResults', { query: trimmed })
              : records.length > 0
                ? t('results', { count: records.length })
                : ''
          : trimmed && trimmed.length < SEARCH_MIN
            ? visible.length === 0
              ? t('noResults', { query: trimmed })
              : t('typeMore')
            : ''

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-[hsl(220_30%_6%/0.45)] backdrop-blur-[2px] data-[state=open]:animate-fade-in motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className="fixed inset-x-3 top-[10vh] z-modal mx-auto max-w-xl overflow-hidden rounded-xl border border-border bg-elevated text-foreground shadow-xl focus:outline-none data-[state=open]:animate-scale-in motion-reduce:animate-none"
        >
          <DialogPrimitive.Title className="sr-only">{t('title')}</DialogPrimitive.Title>
          <Command label={t('title')} shouldFilter={false} loop className="flex max-h-[min(75dvh,32rem)] flex-col">
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              {search.status === 'loading' ? (
                <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-muted" />
              ) : (
                <Search aria-hidden className="size-4 shrink-0 text-muted" />
              )}
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder={t('placeholder')}
                dir="auto"
                aria-describedby="palette-status"
                className="h-14 w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted sm:h-12 sm:text-sm"
              />
              <Kbd className="hidden sm:inline-flex">Esc</Kbd>
            </div>
            <Command.List className="flex-1 overflow-y-auto overscroll-contain p-2 scroll-py-2">
              {groups.map(([group, items]) => (
                <Command.Group
                  key={group}
                  heading={t(`groups.${group}`)}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted"
                >
                  {items.map((item) => {
                    const Icon = iconFor(item, dark)
                    return (
                      <Command.Item
                        key={item.id}
                        value={item.id}
                        onSelect={() => choose(item)}
                        className={cn(
                          'group flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-foreground-secondary outline-none',
                          'data-[selected=true]:bg-primary-subtle data-[selected=true]:text-foreground',
                        )}
                      >
                        <Icon aria-hidden className="size-4 shrink-0 text-muted group-data-[selected=true]:text-primary" />
                        <span dir="auto" className="min-w-0 flex-1 truncate text-start">
                          {item.label}
                        </span>
                        {item.external && (
                          <>
                            <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted rtl:-scale-x-100" />
                            <span className="sr-only">({t('external')})</span>
                          </>
                        )}
                        {item.meta && <span className="shrink-0 whitespace-nowrap text-xs text-muted">{item.meta}</span>}
                        {item.shortcut ? (
                          <span className="hidden sm:inline-flex" aria-hidden>
                            <Keys keys={item.shortcut} then="›" />
                          </span>
                        ) : (
                          <CornerDownLeft aria-hidden className="invisible size-4 shrink-0 text-muted group-data-[selected=true]:visible rtl:-scale-x-100" />
                        )}
                      </Command.Item>
                    )
                  })}
                </Command.Group>
              ))}
            </Command.List>
            {/* Outside the listbox: a status line is not an option. Announced politely. */}
            <p
              id="palette-status"
              role="status"
              aria-live="polite"
              data-search-state={search.status}
              className={cn('px-4 text-sm', status ? 'border-t border-border py-2.5 text-muted' : 'sr-only')}
            >
              {status}
            </p>
            <div className="hidden items-center gap-4 border-t border-border bg-surface px-4 py-2 text-xs text-muted sm:flex" aria-hidden>
              <span className="inline-flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                {t('footer.move')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>↵</Kbd>
                {t('footer.open')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>Esc</Kbd>
                {t('footer.close')}
              </span>
            </div>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
