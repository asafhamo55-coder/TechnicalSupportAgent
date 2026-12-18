'use client'

import { useEffect, useState } from 'react'

/** Fired by the header's search button; CommandCenter (mounted in the layout) opens the palette. */
export const OPEN_PALETTE_EVENT = 'support:open-palette'

export function openPalette() {
  window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))
}

/** "⌘" on Apple devices, "Ctrl" elsewhere. "Ctrl" until mounted, so server and client markup agree. */
export function useModKeyLabel(): string {
  const [label, setLabel] = useState('Ctrl')
  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) setLabel('⌘')
  }, [])
  return label
}
