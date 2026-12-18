'use client'

import { useState } from 'react'
import { Check, Copy, Lightbulb } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Diagnosis } from '@/lib/ai/schemas'
import { Badge } from '@/ui/components/Badge'
import { Button } from '@/ui/components/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/Card'

export function Recommendations({
  recommendations,
  replyDraft = '',
}: {
  recommendations: Diagnosis['recommendations']
  /** Legacy: the case page now writes replies in the customer message composer. */
  replyDraft?: string
}) {
  const t = useTranslations('case.recommendations')
  const [copied, setCopied] = useState(false)
  if (recommendations.length === 0 && !replyDraft.trim()) return null

  async function copy() {
    try {
      await navigator.clipboard.writeText(replyDraft)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card role="region" aria-labelledby="recommendations">
      <CardHeader>
        <CardTitle as="h3" id="recommendations" className="flex items-center gap-2">
          <Lightbulb aria-hidden className="size-5 text-primary" />
          <span>{t('heading')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {recommendations.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {recommendations.map((r, i) => (
              <li key={i} className="flex flex-col items-start gap-1">
                <Badge variant="neutral">{t(`kind.${r.kind}`)}</Badge>
                <p className="whitespace-pre-wrap text-base text-foreground">{r.text}</p>
              </li>
            ))}
          </ul>
        ) : null}
        {replyDraft.trim() ? (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-subtle p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">{t('replyDraft')}</h3>
              <Button variant="secondary" size="md" className="min-h-11" icon={copied ? <Check /> : <Copy />} onClick={copy}>
                {copied ? t('copied') : t('copy')}
              </Button>
            </div>
            <p className="whitespace-pre-wrap text-base text-foreground">{replyDraft}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
