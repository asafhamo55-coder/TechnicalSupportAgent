'use client'

import { useActionState, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Textarea } from '@/ui/components/Textarea'
import { Alert } from '@/ui/components/Alert'
import { createCaseAction, type CreateCaseState } from '@/lib/cases/actions'
import { relatedKnowledgeAction } from '@/lib/assist/actions'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { AssistPanel } from '@/components/assist/AssistPanel'

const SEARCH_DEBOUNCE_MS = 700

const field = 'flex flex-col gap-1.5 text-sm font-medium'
const select = 'min-h-11 rounded-md border border-border-strong bg-surface px-3 text-base'

export function NewTicketForm({ locale }: { locale: 'he' | 'en' }) {
  const t = useTranslations('newTicket')
  const [state, action, pending] = useActionState<CreateCaseState, FormData>(createCaseAction, {})
  const [text, setText] = useState('')
  const [related, setRelated] = useState<RetrievedItem[]>([])

  // Related knowledge refreshes shortly after typing pauses; guidance itself is instant.
  useEffect(() => {
    if (text.trim().length < 15) return setRelated([])
    let live = true
    const id = setTimeout(async () => {
      const items = await relatedKnowledgeAction(text)
      if (live) setRelated(items)
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [text])

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        <label className={field}>
          {t('body')}
          <Textarea
            name="body"
            required
            minLength={10}
            rows={10}
            className="text-base"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="text-xs font-normal text-muted">{t('bodyHint')}</span>
        </label>
        <details className="rounded-md border border-border p-3">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('more')}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={field}>
              {t('version')}
              <Input name="priorityVersion" placeholder={t('versionHint')} pattern="\d{2}\.\d" dir="ltr" inputMode="decimal" />
            </label>
            <label className={field}>
              {t('label')}
              <Input name="label" maxLength={80} />
            </label>
            <label className={field}>
              {t('deployment')}
              <select name="deployment" defaultValue="unknown" className={select}>
                <option value="unknown">{t('unknown')}</option>
                <option value="cloud">{t('cloud')}</option>
                <option value="onprem">{t('onprem')}</option>
              </select>
            </label>
            <label className={field}>
              {t('interface')}
              <select name="interface" defaultValue="unknown" className={select}>
                <option value="unknown">{t('unknown')}</option>
                <option value="web">{t('web')}</option>
                <option value="windows">{t('windows')}</option>
              </select>
            </label>
          </div>
        </details>
        {state.error && <Alert variant="error">{t('invalid', { fields: state.error })}</Alert>}
        <Button type="submit" size="lg" disabled={pending}>
          {t('submit')}
        </Button>
      </form>
      <AssistPanel text={text} locale={locale} related={related} />
    </div>
  )
}
