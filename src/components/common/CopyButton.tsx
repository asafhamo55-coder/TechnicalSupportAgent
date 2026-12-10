'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'

export function formatSteps(steps: string[]): string {
  return steps.length === 1 ? steps[0] : steps.map((s, i) => `${i + 1}. ${s}`).join('\n')
}

/** One-tap copy with a short "Copied" confirmation. `label` overrides the default "Copy". */
export function CopyButton({
  text,
  label,
  variant = 'ghost',
  iconOnly = false,
}: {
  text: string
  label?: string
  variant?: 'ghost' | 'secondary' | 'outline'
  iconOnly?: boolean
}) {
  const t = useTranslations('common')
  const [copied, setCopied] = useState(false)
  const name = copied ? t('copied') : (label ?? t('copy'))

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button type="button" variant={variant} size={iconOnly ? 'icon' : 'sm'} onClick={copy} aria-label={name} title={name} icon={copied ? <Check /> : <Copy />}>
      {iconOnly ? null : name}
    </Button>
  )
}
