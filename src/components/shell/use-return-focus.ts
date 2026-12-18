'use client'

import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * Focus return for a Radix dialog opened without a Dialog.Trigger (by a shortcut, or from another
 * component). Radix returns focus to its trigger, and with no trigger focus would fall to <body>;
 * this remembers what had focus when the dialog opened and puts it back on close.
 * Pass the result as the content's `onCloseAutoFocus`.
 */
export function useReturnFocus(open: boolean, after?: () => void) {
  const previous = useRef<HTMLElement | null>(null)
  // A layout effect runs before Radix moves focus into the dialog (that happens in an effect).
  useLayoutEffect(() => {
    if (open) previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }, [open])
  return useCallback(
    (e: Event) => {
      const el = previous.current
      previous.current = null
      if (el && el.isConnected && el !== document.body) {
        e.preventDefault()
        el.focus({ preventScroll: true })
      }
      after?.()
    },
    [after],
  )
}
