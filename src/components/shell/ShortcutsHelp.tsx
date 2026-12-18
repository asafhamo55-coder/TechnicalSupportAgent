'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Keys } from './Kbd'
import { useModKeyLabel } from './palette-events'
import { useReturnFocus } from './use-return-focus'

type Row = { keys: string[]; label: 'palette' | 'newTicket' | 'focusSearch' | 'goHome' | 'goCases' | 'goKnowledge' | 'help'; chord?: boolean }

/** The "?" dialog: every keyboard shortcut, in the order someone would learn them. */
export function ShortcutsHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations('palette.shortcuts')
  const mod = useModKeyLabel()
  const returnFocus = useReturnFocus(open)
  const rows: Row[] = [
    { keys: [mod, 'K'], label: 'palette', chord: true },
    { keys: ['N'], label: 'newTicket' },
    { keys: ['/'], label: 'focusSearch' },
    { keys: ['G', 'H'], label: 'goHome' },
    { keys: ['G', 'C'], label: 'goCases' },
    { keys: ['G', 'K'], label: 'goKnowledge' },
    { keys: ['?'], label: 'help' },
  ]
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-[hsl(220_30%_6%/0.45)] backdrop-blur-[2px] data-[state=open]:animate-fade-in motion-reduce:animate-none" />
        <DialogPrimitive.Content
          onCloseAutoFocus={returnFocus}
          className="fixed inset-x-3 top-[10vh] z-modal mx-auto max-h-[80dvh] max-w-md overflow-y-auto rounded-xl border border-border bg-elevated p-5 text-foreground shadow-xl focus:outline-none data-[state=open]:animate-scale-in motion-reduce:animate-none sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <DialogPrimitive.Title className="text-lg font-semibold leading-snug">{t('title')}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label={t('close')}
              className="-me-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="mt-1 text-sm text-foreground-secondary">{t('intro')}</DialogPrimitive.Description>
          <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
            {rows.map((r) => (
              <li key={r.label} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{t(r.label)}</span>
                <Keys keys={r.keys} chord={r.chord} then={t('then')} />
              </li>
            ))}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
