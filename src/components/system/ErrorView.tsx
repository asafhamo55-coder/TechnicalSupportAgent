'use client'

import { House, RotateCcw, TriangleAlert } from 'lucide-react'
import { Button, buttonVariants } from '@/ui/components/Button'

export type ErrorLabels = {
  title: string
  body: string
  tryAgain: string
  home: string
  reference: string
  referenceHint: string
}

/**
 * The friendly error screen: what happened in plain words, "Try again" (re-renders the segment),
 * "Home", and a reference to quote. Takes no error object on purpose: a message or stack must never
 * reach the screen.
 */
export function ErrorView({
  locale,
  labels,
  errorRef,
  onRetry,
  headingLevel = 'h1',
}: {
  locale: 'he' | 'en'
  labels: ErrorLabels
  errorRef: string
  onRetry: () => void
  headingLevel?: 'h1' | 'h2'
}) {
  const Heading = headingLevel
  return (
    <div role="alert" className="mx-auto flex w-full max-w-xl flex-col py-6 sm:py-12">
      <div className="flex flex-col items-center rounded-xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
        <div aria-hidden className="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-danger-subtle text-danger shadow-xs [&_svg]:size-6">
          <TriangleAlert />
        </div>
        <Heading className="text-base font-semibold text-foreground">{labels.title}</Heading>
        <p className="mt-1 max-w-md text-sm text-muted">{labels.body}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" onClick={onRetry}>
            <RotateCcw aria-hidden />
            {labels.tryAgain}
          </Button>
          <a href={`/${locale}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            <House aria-hidden />
            {labels.home}
          </a>
        </div>
        <p className="mt-6 text-xs text-muted">
          {labels.reference}:{' '}
          <code dir="ltr" className="num select-all rounded bg-subtle px-1.5 py-0.5 font-mono text-foreground-secondary">
            {errorRef}
          </code>
        </p>
        <p className="mt-1 text-xs text-muted">{labels.referenceHint}</p>
      </div>
    </div>
  )
}
