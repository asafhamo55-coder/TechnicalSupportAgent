'use client'

import { useId, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Flag } from 'lucide-react'
import { TAXONOMY } from '@/lib/ai/schemas'
import { FEEDBACK_REASONS, type FeedbackReason, type HintFeedbackInput, type HintFeedbackResult, type PanelSnapshot } from '@/lib/assist/feedback'
import { Button } from '@/ui/components/Button'

const select =
  'min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * "This hint is wrong": a small inline form under the rules guidance. What was wrong, an optional
 * correct area and note; the ticket is scrubbed on the server before it is stored.
 */
export function HintFeedback({
  text,
  panel,
  onSave,
}: {
  text: string
  panel: PanelSnapshot
  onSave: (input: HintFeedbackInput) => Promise<HintFeedbackResult>
}) {
  const t = useTranslations()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reasons, setReasons] = useState<FeedbackReason[]>([])
  const [area, setArea] = useState('')
  const [note, setNote] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')

  if (state === 'saved')
    return (
      <p role="status" className="text-sm text-muted">
        {t('feedback.thanks')}
      </p>
    )
  if (!open)
    return (
      <div>
        <Button type="button" variant="ghost" size="sm" icon={<Flag />} onClick={() => setOpen(true)}>
          {t('feedback.open')}
        </Button>
      </div>
    )

  const toggle = (r: FeedbackReason) => setReasons((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]))
  async function send() {
    if (reasons.length === 0) return
    setState('saving')
    const res = await onSave({
      text,
      panel,
      reasons,
      note: note.trim() || undefined,
      correctArea: area ? (area as HintFeedbackInput['correctArea']) : null,
    })
    setState(res.ok ? 'saved' : 'failed')
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-subtle/60 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-foreground">{t('feedback.whatWrong')}</legend>
        {FEEDBACK_REASONS.map((r) => (
          <label key={r} htmlFor={`${id}-${r}`} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input id={`${id}-${r}`} type="checkbox" className="size-4 shrink-0 accent-primary" checked={reasons.includes(r)} onChange={() => toggle(r)} />
            {t(`feedback.reason.${r}`)}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {t('feedback.correctArea')}
        <select value={area} onChange={(e) => setArea(e.target.value)} className={select}>
          <option value="">{t('feedback.dontKnow')}</option>
          {TAXONOMY.map((k) => (
            <option key={k} value={k}>
              {t(`taxonomy.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {t('feedback.note')}
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={2000}
          rows={3}
          dir="auto"
          className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <p className="text-xs text-muted">{t('feedback.privacy')}</p>
      {state === 'failed' && (
        <p role="alert" className="text-sm text-danger">
          {t('feedback.failed')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" disabled={reasons.length === 0 || state === 'saving'} loading={state === 'saving'}>
          {t('feedback.send')}
        </Button>
        <Button type="button" variant="ghost" size="md" onClick={() => setOpen(false)}>
          {t('feedback.cancel')}
        </Button>
      </div>
    </form>
  )
}
