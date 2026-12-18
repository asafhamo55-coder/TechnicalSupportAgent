'use client'

import { MotionConfig } from 'framer-motion'

/**
 * Every framer-motion animation in the app follows the OS "reduce motion" setting: movement is
 * dropped, opacity fades stay. (CSS animations are handled by the Tailwind preset's
 * prefers-reduced-motion rule.)
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
