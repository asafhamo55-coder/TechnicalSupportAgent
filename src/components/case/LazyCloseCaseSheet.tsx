'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import type { CloseDraft } from '@/lib/cases/schemas'

const load = () => import('./CloseCaseSheet')

const Sheet = dynamic(() => load().then((m) => m.CloseCaseSheet), {
  ssr: false,
  loading: () => <TriggerButton />,
})

function TriggerButton({ onClick, onWarm }: { onClick?: () => void; onWarm?: () => void }) {
  const t = useTranslations('caseView')
  return (
    <Button size="lg" onClick={onClick} onPointerEnter={onWarm} onFocus={onWarm} disabled={!onClick}>
      {t('close')}
    </Button>
  )
}

/**
 * "Close case" with the dialog (and its form) loaded on demand: the page ships only the button, and
 * the sheet's code is fetched on hover/focus, or at the latest on click. Same props as CloseCaseSheet,
 * which renders an identical trigger once loaded, so nothing moves.
 */
export function LazyCloseCaseSheet(props: {
  caseId: string
  initial: CloseDraft
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [wanted, setWanted] = useState(props.open)
  if (props.open && !wanted) setWanted(true)
  if (!wanted)
    return (
      <TriggerButton
        onWarm={() => void load()}
        onClick={() => {
          setWanted(true)
          props.onOpenChange(true)
        }}
      />
    )
  return <Sheet {...props} />
}
