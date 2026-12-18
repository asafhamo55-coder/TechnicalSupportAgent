import * as React from 'react'
import { Card } from '@/ui/components/Card'
import { Skeleton as Block } from '@/ui/components/Skeleton'
import { cn } from '@/ui/lib/cn'

/**
 * Loading placeholders, one per route, shaped like the page that replaces them (same container
 * width, header, card paddings and list rows), so nothing jumps when the data arrives. Server
 * components with no JS. The shimmer stops under prefers-reduced-motion.
 */

const S = ({ className }: { className?: string }) => <Block className={cn('motion-reduce:animate-none', className)} />

function Busy({ label, className, children }: { label: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className} data-testid="route-skeleton">
      {/* Every block is aria-hidden; the label is last so it never takes the first slot of space-y. */}
      {children}
      <span className="sr-only">{label}</span>
    </div>
  )
}

/** Page header: h1 (text-2xl) and a one-line description, optional action button on the side. */
function Header({ action = false, description = true }: { action?: boolean; description?: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0 flex-1 space-y-1">
        <S className="h-8 w-56 max-w-full" />
        {description && <S className="h-5 w-96 max-w-full" />}
      </div>
      {action && <S className="h-11 w-40 shrink-0 rounded-lg" />}
    </div>
  )
}

/** A bordered list of case rows (title, status line, meta), like the home and cases lists. */
function Rows({ count, lines = 2 }: { count: number; lines?: 2 | 3 }) {
  return (
    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-11 items-center gap-3 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <S className={cn('h-5', i % 2 ? 'w-2/3' : 'w-4/5')} />
            {lines === 3 && <S className="h-4 w-1/2" />}
            <S className="h-4 w-40" />
          </div>
          <S className="size-5 shrink-0 rounded" />
        </div>
      ))}
    </div>
  )
}

export function HomeSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto block w-full max-w-5xl space-y-6">
      <Header />
      <Card variant="elevated" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="w-full max-w-prose space-y-2">
          <S className="h-5 w-full" />
          <S className="h-5 w-2/3" />
        </div>
        <S className="h-14 w-full shrink-0 rounded-lg sm:w-52" />
      </Card>
      <section className="flex flex-col gap-3">
        <S className="h-7 w-44" />
        <Rows count={3} lines={3} />
      </section>
    </Busy>
  )
}

export function CasesSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto block w-full max-w-5xl space-y-6">
      <Header action />
      <Card>
        <div className="flex flex-col gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <S className="h-11 min-w-0 flex-1 rounded-lg sm:basis-56" />
          <S className="h-11 w-full rounded-lg sm:w-48" />
          <S className="h-11 w-full rounded-lg sm:w-48" />
          <S className="h-11 w-full rounded-lg sm:w-24" />
        </div>
      </Card>
      <section className="flex flex-col gap-2">
        <S className="h-5 w-24" />
        <Rows count={6} />
      </section>
    </Busy>
  )
}

export function CaseSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex min-h-11 items-center">
          <S className="h-5 w-28" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <S className="h-8 w-72 max-w-full" />
              <S className="h-6 w-20 rounded-full" />
            </div>
            <S className="h-5 w-80 max-w-full" />
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <S className="h-11 w-44 rounded-lg" />
          </div>
        </div>
      </div>
      <Card className="flex flex-col gap-2 p-4 sm:p-5">
        <S className="h-4 w-20" />
        <div className="space-y-3 pt-1.5">
          <S className="h-4 w-full" />
          <S className="h-4 w-full" />
          <S className="h-4 w-3/5" />
        </div>
      </Card>
      <Card className="p-4 sm:p-5">
        <S className="h-24 w-full rounded-lg" />
      </Card>
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <S className="h-6 w-48" />
        <S className="h-4 w-full" />
        <S className="h-4 w-4/5" />
        <S className="h-4 w-2/3" />
      </Card>
    </Busy>
  )
}

export function NewTicketSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto block w-full max-w-7xl space-y-6">
      <Header />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-8">
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-2">
            <S className="h-6 w-40" />
            <S className="h-44 w-full rounded-lg sm:h-56" />
            <S className="h-5 w-3/4" />
          </div>
          <S className="h-24 w-full rounded-lg" />
          <S className="h-11 w-full rounded-lg" />
          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <S className="h-11 w-full rounded-lg sm:w-48" />
            <S className="h-11 w-full rounded-lg sm:w-36" />
          </div>
        </Card>
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <S className="h-6 w-48" />
          <S className="h-4 w-full" />
          <S className="h-4 w-5/6" />
          <S className="h-4 w-2/3" />
          <S className="h-28 w-full rounded-lg" />
        </Card>
      </div>
    </Busy>
  )
}

export function KnowledgeSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto block w-full max-w-5xl space-y-6">
      <Header />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="flex flex-col gap-3 p-5">
            <S className="h-4 w-24" />
            <S className="h-8 w-20" />
            <S className="h-4 w-32" />
          </Card>
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <S className="h-7 w-36" />
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="flex flex-col gap-3 p-4 sm:p-5">
              <S className="h-5 w-40" />
              <S className="h-4 w-3/4" />
              <S className="h-4 w-1/2" />
              <S className="h-2 w-full rounded-full" />
              <S className="h-3 w-28" />
            </Card>
          ))}
        </div>
      </section>
    </Busy>
  )
}

export function AccountSkeleton({ label }: { label: React.ReactNode }) {
  return (
    <Busy label={label} className="mx-auto block w-full max-w-xl space-y-6">
      <Header description={false} />
      <Card>
        <div className="flex flex-col gap-1 p-5">
          <S className="h-6 w-48" />
          <S className="h-5 w-full" />
        </div>
        <div className="flex flex-col gap-4 p-5 pt-0">
          <div className="flex flex-col gap-1.5">
            <S className="h-5 w-32" />
            <S className="h-11 w-full rounded-lg" />
            <S className="h-4 w-48" />
          </div>
          <div className="flex flex-col gap-1.5">
            <S className="h-5 w-32" />
            <S className="h-11 w-full rounded-lg" />
          </div>
          <S className="h-11 w-full rounded-lg" />
        </div>
      </Card>
    </Busy>
  )
}
