'use client'

import { Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTheme } from '@/ui/lib/theme'
import { cn } from '@/ui/lib/cn'

/** Light / dark switch. The initial theme is applied before paint by THEME_INIT_SCRIPT (root layout). */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations('theme')
  const { resolved, setTheme } = useTheme()
  const dark = resolved === 'dark'
  const label = dark ? t('toLight') : t('toDark')
  const Icon = dark ? Sun : Moon
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground-secondary transition-colors',
        'hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  )
}
