'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CircleHelp, X } from 'lucide-react'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { BidiText } from '@/components/common/BidiText'

export const ONBOARDING_KEY = 'psa.onboarding.dismissed'

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === '1'
  } catch {
    return false
  }
}

function writeDismissed(value: boolean) {
  try {
    if (value) window.localStorage.setItem(ONBOARDING_KEY, '1')
    else window.localStorage.removeItem(ONBOARDING_KEY)
  } catch {
    // Storage blocked (private window): the guide simply shows again next time.
  }
}

/**
 * First-run guide: three steps from ticket to saved fix. Dismissal is remembered in this browser;
 * a small "How this works" button brings it back.
 */
export function HowItWorks() {
  // null until mounted: the server cannot know what this browser dismissed, so render nothing first.
  const [dismissed, setDismissed] = useState<boolean | null>(null)
  useEffect(() => setDismissed(readDismissed()), [])
  const t = useTranslations('onboarding')

  if (dismissed === null) return null
  const set = (v: boolean) => {
    writeDismissed(v)
    setDismissed(v)
  }

  if (dismissed) {
    return (
      <Button variant="ghost" size="sm" className="-ms-2 w-fit text-muted" onClick={() => set(false)}>
        <CircleHelp aria-hidden />
        {t('show')}
      </Button>
    )
  }

  const steps = [1, 2, 3] as const
  return (
    <Card variant="subtle" role="region" aria-labelledby="how-it-works" className="relative p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 id="how-it-works" className="text-base font-semibold text-foreground">
          {t('title')}
        </h2>
        <Button variant="ghost" size="icon-sm" aria-label={t('dismiss')} className="-me-1.5 -mt-1.5" onClick={() => set(true)}>
          <X aria-hidden />
        </Button>
      </div>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {steps.map((n) => (
          <li key={n} className="flex min-w-0 gap-3">
            <span
              aria-hidden
              className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-fg"
            >
              {n}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium text-foreground">
                <BidiText text={t(`step${n}Title`)} />
              </span>
              <span className="text-sm text-foreground-secondary">
                <BidiText text={t(`step${n}Body`)} />
              </span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex justify-end">
        <Button variant="secondary" onClick={() => set(true)}>
          {t('dismiss')}
        </Button>
      </div>
    </Card>
  )
}
