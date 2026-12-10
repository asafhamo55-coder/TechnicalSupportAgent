import { cn } from '@/ui/lib/cn'

/** "1. Reproduce the issue" → ['1', 'Reproduce the issue']; unnumbered titles → [null, title]. */
export function splitStepTitle(title: string): [string | null, string] {
  const m = /^(\d+)\.\s*(.*)$/.exec(title)
  return m ? [m[1], m[2]] : [null, title]
}

/** The round step number drawn beside a step heading. Decorative: the heading carries the number. */
export function StepMarker({ n, className }: { n: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'num grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-fg shadow-xs ring-4 ring-primary-subtle',
        className,
      )}
    >
      {n ?? '•'}
    </span>
  )
}

/**
 * Heading text for a numbered step. The number is shown by `StepMarker`, so here it is kept for
 * screen readers only: the accessible name (and textContent) stays the full "1. Reproduce the issue".
 */
export function StepTitleText({ title }: { title: string }) {
  const [n, label] = splitStepTitle(title)
  if (!n) return <>{title}</>
  return (
    <>
      <span className="sr-only">{n}.</span> {label}
    </>
  )
}
