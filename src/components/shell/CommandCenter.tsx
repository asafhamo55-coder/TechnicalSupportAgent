'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AnimatePresence, motion } from 'framer-motion'
import type { Locale } from '@/i18n/dir'
import { createShortcutMatcher, SEQUENCE_MS, type ShortcutAction } from './shortcuts'
import { OPEN_PALETTE_EVENT } from './palette-events'
import { ShortcutsHelp } from './ShortcutsHelp'
import { SupportPalette } from './SupportPalette'

const PATHS: Partial<Record<ShortcutAction, string>> = { newTicket: '/cases/new', goHome: '', goCases: '/cases', goKnowledge: '/knowledge' }

/** True while another modal (a sheet or confirm dialog) owns the keyboard. */
function otherDialogOpen(): boolean {
  return Boolean(document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'))
}

/**
 * Keyboard layer for the signed-in app: the command palette (Ctrl/⌘ K or the header's search
 * button), single-key shortcuts and the "?" help. Renders nothing on the sign-in page.
 */
export function CommandCenter({ locale }: { locale: Locale }) {
  const t = useTranslations('palette')
  const router = useRouter()
  const pathname = usePathname() ?? `/${locale}`
  const signedInArea = !/\/login\/?$/.test(pathname)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [pendingG, setPendingG] = useState(false)
  const matcher = useRef(createShortcutMatcher())

  const run = useCallback(
    (action: ShortcutAction) => {
      switch (action) {
        case 'palette':
          setHelpOpen(false)
          setPaletteOpen((o) => !o)
          return
        case 'help':
          setHelpOpen(true)
          return
        case 'focusSearch': {
          // The list on this page has its own search box (Cases): use it. Otherwise, search everything.
          const box = document.querySelector<HTMLInputElement>('main input[type="search"]')
          if (box) {
            box.focus()
            box.select()
          } else setPaletteOpen(true)
          return
        }
        case 'newTicket':
          if (/\/cases\/new\/?$/.test(pathname)) {
            document.getElementById('ticket-body')?.focus()
            return
          }
          router.push(`/${locale}${PATHS.newTicket}`)
          return
        default:
          router.push(`/${locale}${PATHS[action] ?? ''}`)
      }
    },
    [locale, pathname, router],
  )

  useEffect(() => {
    if (!signedInArea) return
    const onOpen = () => setPaletteOpen(true)
    let clear: ReturnType<typeof setTimeout> | undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const action = matcher.current.match(e)
      const pending = matcher.current.pending()
      setPendingG(pending)
      clearTimeout(clear)
      if (pending) clear = setTimeout(() => setPendingG(false), SEQUENCE_MS)
      if (!action) return
      // Ctrl/⌘ K always works; other shortcuts wait while a dialog (palette, help, a sheet) is open.
      if (action !== 'palette' && otherDialogOpen()) return
      e.preventDefault()
      run(action)
    }
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen)
      window.removeEventListener('keydown', onKey)
      clearTimeout(clear)
    }
  }, [signedInArea, run])

  if (!signedInArea) return null
  return (
    <>
      <SupportPalette open={paletteOpen} onOpenChange={setPaletteOpen} locale={locale} onShowHelp={() => setHelpOpen(true)} />
      <ShortcutsHelp open={helpOpen} onOpenChange={setHelpOpen} />
      {/* After G: which second keys go where. framer-motion honours reduced motion (MotionProvider). */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-toast flex justify-center px-4 md:bottom-6">
        <AnimatePresence>
          {pendingG && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.15 }}
              className="rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground shadow-lg"
            >
              {t('pendingG')}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}
