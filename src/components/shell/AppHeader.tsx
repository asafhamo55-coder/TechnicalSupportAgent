'use client'

import { Suspense } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BookOpen, FilePlus2, House, LifeBuoy, LogOut, ListChecks, Search, UserRound, type LucideIcon } from 'lucide-react'
import { LocaleToggle } from '@/components/LocaleToggle'
import { cn } from '@/ui/lib/cn'
import { openPalette, useModKeyLabel } from './palette-events'
import { ThemeToggle } from './ThemeToggle'
import { signOutAction } from './sign-out'
import { RECENT_KEY } from './palette-model'

/** P-056: the palette's recent list holds case titles, so it must not outlive the session. */
export function clearRecent() {
  try {
    window.localStorage.removeItem(RECENT_KEY)
  } catch {
    // Storage disabled: nothing was persisted.
  }
}

type NavKey = 'home' | 'newTicket' | 'cases' | 'knowledge' | 'account'

/** `label` is the message key; Knowledge keeps its label in its own namespace. */
const NAV: { key: NavKey; path: string; icon: LucideIcon; label: string }[] = [
  { key: 'home', path: '', icon: House, label: 'nav.home' },
  { key: 'newTicket', path: '/cases/new', icon: FilePlus2, label: 'nav.newTicket' },
  { key: 'cases', path: '/cases', icon: ListChecks, label: 'nav.cases' },
  { key: 'knowledge', path: '/knowledge', icon: BookOpen, label: 'knowledge.nav' },
  { key: 'account', path: '/account', icon: UserRound, label: 'nav.account' },
]

const under = (rest: string, path: string) => rest === path || rest.startsWith(`${path}/`)

/** Which nav entry owns the current URL ("/he/cases/123" → cases, "/he/cases/new" → newTicket). */
export function activeNav(pathname: string, locale: string): NavKey | null {
  const rest = (pathname.replace(new RegExp(`^/${locale}(?=/|$)`), '') || '/').replace(/(.)\/$/, '$1')
  if (rest === '/') return 'home'
  if (rest === '/cases/new') return 'newTicket'
  if (under(rest, '/cases')) return 'cases'
  if (under(rest, '/knowledge')) return 'knowledge'
  if (under(rest, '/account')) return 'account'
  return null
}

/** The square brand mark: blue tile, life-buoy glyph, teal accent dot. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('relative grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-fg shadow-xs', className)}>
      <LifeBuoy className="size-[18px]" strokeWidth={2.25} />
      <span className="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full bg-teal-brand ring-2 ring-background" />
    </span>
  )
}

/** Opens the command palette (also Ctrl/⌘ K). Icon-only on small screens, a search field look on wide ones. */
function SearchButton({ label }: { label: string }) {
  const mod = useModKeyLabel()
  // The accessible name is the visible text (WCAG 2.5.3); the key hint is CSS-generated content,
  // so it is shown but neither read twice nor counted as part of the name.
  return (
    <button
      type="button"
      onClick={openPalette}
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      title={`${label} (${mod} K)`}
      className={cn(
        'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-sm text-foreground-secondary transition-colors',
        'hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'xl:me-1 xl:h-9 xl:min-w-52 xl:justify-start xl:border xl:border-input xl:bg-surface xl:px-2.5 xl:shadow-xs',
      )}
    >
      <Search aria-hidden className="size-[18px] shrink-0 xl:size-4" />
      <span className="flex-1 truncate text-start max-xl:sr-only">{label}</span>
      <span
        aria-hidden
        dir="ltr"
        data-keys={`${mod} K`}
        className="hidden rounded-md border border-border-strong bg-subtle px-1.5 text-xs font-medium text-foreground-secondary after:content-[attr(data-keys)] xl:inline"
      />
    </button>
  )
}

/**
 * App chrome: a sticky top bar (brand, desktop nav, language, theme, sign out) and, on phones, a
 * bottom tab bar with the same five destinations. A lighter, RTL-correct take on src/ui AppShell:
 * five destinations do not earn a sidebar, and the shared AppShell positions its drawer with
 * physical left/right, which would open from the wrong side in Hebrew.
 * On the sign-in page only the brand, language and theme are shown.
 */
export function AppHeader({ locale }: { locale: 'he' | 'en' }) {
  const t = useTranslations()
  const pathname = usePathname() ?? `/${locale}`
  const signedInArea = !/\/login\/?$/.test(pathname)
  const active = activeNav(pathname, locale)
  const items = NAV.map((n) => ({ ...n, href: `/${locale}${n.path}`, label: t(n.label), current: active === n.key }))

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-fg focus:shadow-lg"
      >
        {t('nav.skip')}
      </a>
      {/* Opaque, on the one z-index scale (z-header): content scrolling under the bar is hidden, never
          seen through it. Its height is --header-h, which sticky columns use as their top offset. */}
      <header data-app-header className="sticky top-0 z-header border-b border-border bg-background print:hidden">
        <div className="mx-auto flex h-topbar max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <a
            href={`/${locale}`}
            className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg pe-2 text-[15px] font-semibold tracking-[-0.01em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
            <span className="truncate max-lg:sr-only">{t('app.name')}</span>
          </a>

          {signedInArea && (
            <nav aria-label={t('nav.primary')} className="ms-2 hidden md:block lg:ms-4">
              <ul className="flex items-center gap-1">
                {items.map(({ key, href, label, icon: Icon, current }) => (
                  <li key={key}>
                    <a
                      href={href}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium lg:px-3 transition-colors duration-fast',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        current ? 'bg-primary-subtle text-primary' : 'text-foreground-secondary hover:bg-subtle hover:text-foreground',
                      )}
                    >
                      <Icon aria-hidden className="size-4" />
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="ms-auto flex shrink-0 items-center gap-1">
            {signedInArea && <SearchButton label={t('palette.open')} />}
            <Suspense>
              <LocaleToggle />
            </Suspense>
            <ThemeToggle />
            {signedInArea && (
              <form action={signOutAction} onSubmit={clearRecent}>
                <input type="hidden" name="locale" value={locale} />
                <button
                  type="submit"
                  title={t('nav.signOut')}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-foreground-secondary transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:px-3"
                >
                  <LogOut aria-hidden className="size-[18px] rtl:-scale-x-100" />
                  <span className="max-lg:sr-only">{t('nav.signOut')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </header>

      {signedInArea && (
        <nav
          aria-label={t('nav.primary')}
          data-tab-bar
          className="fixed inset-x-0 bottom-0 z-header border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
        >
          <ul className="mx-auto flex max-w-md">
            {items.map(({ key, href, label, icon: Icon, current }) => (
              <li key={key} className="flex-1">
                <a
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-xs font-medium leading-tight transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    current ? 'text-primary' : 'text-muted hover:text-foreground',
                  )}
                >
                  {current && <span aria-hidden className="absolute inset-x-4 top-0 h-0.5 rounded-b-full bg-primary" />}
                  <Icon aria-hidden className="size-5" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  )
}
