'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { connectorUrlAction } from '@/lib/health/actions'
import type { ClaudeSetupReason } from '@/lib/health/claude-setup'
import { Alert } from '@/ui/components/Alert'
import { Button } from '@/ui/components/Button'

type CopyState = 'idle' | 'copying' | 'copied' | 'notConfigured' | 'failed'

/**
 * Copies the connector URL, fetched from the server on click so its secret is never in the page.
 * Safari only allows a clipboard write inside the click, so the URL goes in as a pending ClipboardItem.
 */
async function copyConnectorUrl(): Promise<CopyState> {
  let outcome: CopyState = 'failed'
  const text = connectorUrlAction().then((res) => {
    if (res.ok) return res.url
    outcome = res.error === 'notConfigured' ? 'notConfigured' : 'failed'
    throw new Error(res.error)
  })
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((u) => new Blob([u], { type: 'text/plain' })) })])
    } else {
      await navigator.clipboard.writeText(await text)
    }
    return 'copied'
  } catch {
    // The action's own error (set above) wins over the clipboard's.
    await text.catch(() => undefined)
    return outcome
  }
}

/** "Claude isn't connected to the app": shown on an undiagnosed case when the connector looks not added. */
export function ClaudeSetupBanner({ reason }: { reason: ClaudeSetupReason }) {
  const t = useTranslations('caseView.claudeSetup')
  const locale = useLocale()
  const [state, setState] = useState<CopyState>('idle')

  async function onCopy() {
    setState('copying')
    const next = await copyConnectorUrl()
    setState(next)
    if (next === 'copied') setTimeout(() => setState('idle'), 2000)
  }

  const steps = [t('steps.s1'), t('steps.s2'), t('steps.s3'), t('steps.s4'), t('steps.s5')]
  return (
    <Alert
      variant="warning"
      role="region"
      aria-label={t('title')}
      title={t('title')}
      actions={
        <Button type="button" variant="secondary" size="lg" onClick={onCopy} loading={state === 'copying'} icon={state === 'copied' ? <Check /> : <Copy />}>
          {state === 'copied' ? t('copied') : t('copyUrl')}
        </Button>
      }
    >
      <p>{reason === 'never' ? t('never') : t('noResponse')}</p>
      <ol className="mt-2 list-decimal space-y-1 ps-5 marker:text-muted">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted">{t('urlNote')}</p>
      {(state === 'notConfigured' || state === 'failed') && (
        <p role="alert" className="mt-2 font-medium text-foreground">
          {state === 'notConfigured' ? t('notConfigured') : t('copyFailed')} <a href={`/${locale}/account`}>{t('accountLink')}</a>
        </p>
      )}
    </Alert>
  )
}
