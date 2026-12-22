'use client'

import type { AnchorHTMLAttributes } from 'react'
import { openedInClaudeAction } from '@/lib/cases/actions'

/**
 * The "Open in Claude" link. The click also stamps the case as opened (fire-and-forget), so the case page can
 * tell when Claude never reached the connector. The link opens in a new tab whatever the stamp does.
 */
export function OpenInClaudeLink({ caseId, href, onClick, ...rest }: { caseId: string; href: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        onClick?.(e)
        void openedInClaudeAction(caseId).catch(() => undefined)
      }}
    />
  )
}
