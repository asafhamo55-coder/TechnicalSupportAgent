'use client'

import { Suspense } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { FilePlus2, LifeBuoy, LogOut, ListChecks, UserRound, type LucideIcon } from 'lucide-react'
import { LocaleToggle } from '@/components/LocaleToggle'
import { cn } from '@/ui/lib/cn'
import { ThemeToggle } from './ThemeToggle'
import { signOutAction } from './sign-out'

type NavKey = 'newTicket' | 'cases' | 'account'

const NAV: { key: NavKey; path: string; icon: LucideIcon }[] = [
  { key: 'newTicket', path: '', icon: FilePlus2 },
  { key: 'cases', path: '/cases', icon: ListChecks },
  { key: 'account', path: '/account', icon: UserRound },
]

/** Which nav entry owns the current URL ("/he/cases/123" → cases). */
export function activeNav(pathname: string, locale: string): NavKey | null {
  const rest = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), '') || '/'
  if (rest === '/') return 'newTicket'
  if (rest === '/cases' || rest.startsWith('/cases/')) return 'cases'
  if (rest === '/account' || rest.startsWith('/account/')) return 'account'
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

/**
 * App chrome: a sticky top bar (brand, desktop nav, language, theme, sign out) and, on phones, a
 * bottom tab bar with the same three destinations. A lighter, RTL-correct take on src/ui AppShell:
 * three destinations do not earn a sidebar, and the shared AppShell positions its drawer with
 * physical left/right, which would open from the wrong side in Hebrew.
 * On the sign-in page only the brand, language and theme are shown.
 */
export function AppHeader({ locale }: { locale: 'he' | 'en' }) {
  const t = useTranslations()
  const pathname = usePathname() ?? `/${locale}`
  const signedInArea = !/\/login\/?$/.test(pathname)
  const active = activeNav(pathname, locale)
  const items = NAV.map((n) => ({ ...n, href: `/${locale}${n.path}`, label: t(`nav.${n.key}`), current: active === n.key }))

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-fg focus:shadow-lg"
      >
        {t('nav.skip')}
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 print:hidden">
        <div className="mx-auto flex h-topbar max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <a
            href={`/${locale}`}
            className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg pe-2 text-[15px] font-semibold tracking-[-0.01em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
            <span className="truncate max-sm:sr-only">{t('app.name')}</span>
          </a>

          {signedInArea && (
            <nav aria-label={t('nav.primary')} className="ms-4 hidden md:block">
              <ul className="flex items-center gap-1">
                {items.map(({ key, href, label, icon: Icon, current }) => (
                  <li key={key}>
                    <a
                      href={href}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-fast',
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
            <Suspense>
              <LocaleToggle />
            </Suspense>
            <ThemeToggle />
            {signedInArea && (
              <form action={signOutAction}>
                <input type="hidden" name="locale" value={locale} />
                <button
                  type="submit"
                  title={t('nav.signOut')}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-foreground-secondary transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:px-3"
                >
                  <LogOut aria-hidden className="size-[18px] rtl:-scale-x-100" />
                  <span className="max-md:sr-only">{t('nav.signOut')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </header>

      {signedInArea && (
        <nav
          aria-label={t('nav.primary')}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden"
        >
          <ul className="mx-auto flex max-w-md">
            {items.map(({ key, href, label, icon: Icon, current }) => (
              <li key={key} className="flex-1">
                <a
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    current ? 'text-primary' : 'text-muted hover:text-foreground',
                  )}
                >
                  {current && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />}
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
