'use client'

import { useState } from 'react'
import { Check, Copy, HelpCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/Card'
import en from '../../../messages/en.json'
import he from '../../../messages/he.json'
import type { UiLocale } from './types'

export type NeedItem = { question: string; why: string }

const FRAME = { en: en.case.customerMessage, he: he.case.customerMessage } as const

/**
 * The missing facts as a polite message to the customer, framed in the UI
 * locale. The questions themselves are already in the UI locale (the agent
 * answers in it). `why` is internal reasoning and is left out.
 */
export function formatCustomerMessage(items: NeedItem[], locale: UiLocale): string {
  const f = FRAME[locale]
  const list = items.map((it, i) => `${i + 1}. ${it.question.trim()}`).join('\n')
  return `${f.greeting}\n\n${f.intro}\n\n${list}\n\n${f.closing}`
}

export function NeedFromCustomer({ items, locale }: { items: NeedItem[]; locale: UiLocale }) {
  const t = useTranslations('case.need')
  const [copied, setCopied] = useState(false)
  if (items.length === 0) return null

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatCustomerMessage(items, locale))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card role="region" aria-labelledby="need-from-customer">
      <CardHeader
        actions={
          <Button variant="secondary" size="md" className="min-h-11" icon={copied ? <Check /> : <Copy />} onClick={copy}>
            {t('copy')}
          </Button>
        }
      >
        <CardTitle as="h3" id="need-from-customer" className="flex items-center gap-2">
          <HelpCircle aria-hidden className="size-5 text-primary" />
          <span>{t('heading', { count: items.length })}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex list-disc flex-col gap-2 ps-5 text-base">
          {items.map((it, i) => (
            <li key={i}>
              <span className="text-foreground">{it.question}</span>
              {it.why ? <span className="block text-sm text-muted">{it.why}</span> : null}
            </li>
          ))}
        </ul>
        <p role="status" aria-live="polite" className="mt-2 text-sm text-success">
          {copied ? t('copied') : ''}
        </p>
      </CardContent>
    </Card>
  )
}
