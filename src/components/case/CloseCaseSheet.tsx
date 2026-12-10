'use client'

import { useState, useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { TAXONOMY } from '@/lib/ai/schemas'
import type { CloseDraft } from '@/lib/cases/schemas'
import { closeCaseAction } from '@/lib/cases/actions'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Textarea } from '@/ui/components/Textarea'
import { Alert } from '@/ui/components/Alert'
import { Dialog, DialogContent, DialogTrigger } from '@/ui/components/Dialog'

const field = 'flex flex-col gap-1.5 text-sm font-medium'

/** Close-case form, pre-filled from the diagnosis (no AI). Target: done in under 30 seconds. */
export function CloseCaseSheet({ caseId, initial }: { caseId: string; initial: CloseDraft }) {
  const t = useTranslations()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CloseDraft>(initial)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const set = <K extends keyof CloseDraft>(k: K, v: CloseDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const submit = () =>
    start(async () => {
      const res = await closeCaseAction(caseId, draft)
      if (res.error) return setError(res.error)
      setOpen(false)
      router.refresh()
    })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg">{t('caseView.close')}</Button>
      </DialogTrigger>
      <DialogContent
        title={t('close.title')}
        size="lg"
        footer={
          <Button onClick={submit} disabled={pending}>
            {pending ? t('close.saving') : t('close.confirm')}
          </Button>
        }
      >
        <fieldset className="flex gap-2">
          <legend className="mb-1.5 text-sm font-medium">{t('close.outcome')}</legend>
          {(['resolved', 'unresolved'] as const).map((o) => (
            <Button key={o} type="button" variant={draft.outcome === o ? 'primary' : 'outline'} onClick={() => set('outcome', o)} aria-pressed={draft.outcome === o}>
              {t(`close.${o}`)}
            </Button>
          ))}
        </fieldset>
        <label className={field}>
          {t('close.titleField')}
          <Input value={draft.title} onChange={(e) => set('title', e.target.value)} />
        </label>
        <label className={field}>
          {t('close.rootCause')}
          <Textarea rows={2} value={draft.rootCause} onChange={(e) => set('rootCause', e.target.value)} />
        </label>
        <label className={field}>
          {draft.outcome === 'resolved' ? t('close.fix') : t('close.fixUnresolved')}
          <Textarea rows={4} value={draft.fixThatWorked} onChange={(e) => set('fixThatWorked', e.target.value)} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={field}>
            {t('close.causeTest')}
            <Textarea rows={3} value={draft.causeTest} onChange={(e) => set('causeTest', e.target.value)} />
          </label>
          <label className={field}>
            {t('close.internalResolution')}
            <Textarea rows={3} value={draft.internalResolution} onChange={(e) => set('internalResolution', e.target.value)} />
          </label>
        </div>
        {/* KCS Issue + Environment are pre-filled from the case; collapsed so closing stays under 30 s. */}
        <details className="rounded-md border border-border px-3 py-2">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('close.more')}</summary>
          <div className="flex flex-col gap-3 pb-2 pt-1">
            <label className={field}>
              {t('close.issue')}
              <Textarea rows={3} value={draft.issue} onChange={(e) => set('issue', e.target.value)} />
            </label>
            <label className={field}>
              {t('close.environment')}
              <Input value={draft.environment} onChange={(e) => set('environment', e.target.value)} />
            </label>
          </div>
        </details>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={field}>
            {t('close.category')}
            <select className="min-h-11 rounded-md border border-border-strong bg-surface px-3 text-base" value={draft.category} onChange={(e) => set('category', e.target.value)}>
              {TAXONOMY.map((k) => (
                <option key={k} value={k}>
                  {t(`taxonomy.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            {t('close.version')}
            <Input dir="ltr" value={draft.priorityVersion ?? ''} onChange={(e) => set('priorityVersion', e.target.value.trim() || null)} />
          </label>
        </div>
        {error && <Alert variant="error">{t('close.error', { fields: error })}</Alert>}
      </DialogContent>
    </Dialog>
  )
}
