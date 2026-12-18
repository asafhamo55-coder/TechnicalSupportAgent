'use client'

import { Monitor } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { pickStepImage } from '@/lib/knowledge/image-view'
import type { SourceRef } from '@/components/case/types'
import { BidiText } from '@/components/common/BidiText'
import { ScreenshotFigure } from './ScreenshotFigure'

/** The parts of a fix step that say which screen it is about (explain.fixWalkthrough[i]). */
export type ScreenStep = { action: string; where?: string; expect?: string; sourceIds: string[] }

/**
 * "How the screen should look" under a fix step: the screenshot (from the items the step cites) whose
 * caption fits the step best, as a tappable thumbnail with a link to the whole article. Renders nothing
 * when no cited item has screenshots.
 *
 * The images come with the case's sources: the case page attaches each cited item's first screenshots
 * (signed URLs, the user's session) with loadThumbnails, so this needs no fetch of its own.
 *
 * INTEGRATION POINT (src/components/case/ExplainView.tsx, inside the fixWalkthrough <li>, right after
 * the chips <div>; one line):
 *
 *   <StepScreenshots step={step} sources={sources} />
 */
export function StepScreenshots({ step, sources }: { step: ScreenStep; sources: SourceRef[] }) {
  const t = useTranslations('library')
  const locale = useLocale()
  const cited = step.sourceIds.map((id) => sources.find((s) => s.itemId === id)).filter((s): s is SourceRef => Boolean(s?.images?.length))
  const image = pickStepImage(
    [step.action, step.where, step.expect].filter(Boolean).join(' '),
    cited.flatMap((s) => s.images ?? []),
  )
  if (!image) return null
  const from = cited.find((s) => s.itemId === image.itemId)

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-subtle/60 p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground-secondary">
        <Monitor aria-hidden className="size-4 shrink-0 text-muted" />
        {t('step.screenHeading')}
      </p>
      <ScreenshotFigure image={image} label={t('article.screenshot', { n: image.ord + 1 })} size="thumb" />
      {from ? (
        <a
          href={`/${locale}/knowledge/${from.itemId}`}
          className="w-fit max-w-full rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [overflow-wrap:anywhere]"
        >
          <BidiText text={t('step.from', { title: from.title })} />
        </a>
      ) : null}
    </div>
  )
}
