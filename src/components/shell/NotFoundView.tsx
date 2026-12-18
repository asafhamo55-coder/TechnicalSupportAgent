'use client'

import { FileQuestion, House, ListChecks } from 'lucide-react'
import { buttonVariants } from '@/ui/components/Button'
import { EmptyState } from '@/ui/components/EmptyState'

export type NotFoundLabels = { title: string; body: string; home: string; cases: string }

/** "Page not found" with the way back: Home (primary) and Cases. */
export function NotFoundView({ locale, labels }: { locale: 'he' | 'en'; labels: NotFoundLabels }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col py-6 sm:py-12">
      <EmptyState
        icon={<FileQuestion />}
        title={labels.title}
        titleAs="h1"
        description={labels.body}
        action={
          <a href={`/${locale}`} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
            <House aria-hidden />
            {labels.home}
          </a>
        }
        secondaryAction={
          <a href={`/${locale}/cases`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            <ListChecks aria-hidden />
            {labels.cases}
          </a>
        }
      />
    </div>
  )
}
