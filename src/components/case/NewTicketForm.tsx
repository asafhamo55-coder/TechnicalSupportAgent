'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Textarea } from '@/ui/components/Textarea'
import { Alert } from '@/ui/components/Alert'
import { createCaseAction, type CreateCaseState } from '@/lib/cases/actions'
import { relatedKnowledgeAction } from '@/lib/assist/actions'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { analyzeTicketAction } from '@/lib/assist/analyze-action'
import { AssistPanel, type AnalysisState } from '@/components/assist/AssistPanel'
import { extractTicketFacts } from '@/lib/assist/facts'

const SEARCH_DEBOUNCE_MS = 700
const ANALYZE_DEBOUNCE_MS = 1500
const ANALYZE_MIN_CHARS = 40

const field = 'flex flex-col gap-1.5 text-sm font-medium'
const select = 'min-h-11 rounded-md border border-border-strong bg-surface px-3 text-base'

export function NewTicketForm({ locale }: { locale: 'he' | 'en' }) {
  const t = useTranslations('newTicket')
  const [state, action, pending] = useActionState<CreateCaseState, FormData>(createCaseAction, {})
  const [text, setText] = useState('')
  const [related, setRelated] = useState<RetrievedItem[]>([])
  // Optional details are read from the ticket text until the technician edits a field themselves.
  const [manual, setManual] = useState<Partial<Record<'priorityVersion' | 'deployment' | 'interface', string>>>({})
  const facts = extractTicketFacts(text)
  const detected = { priorityVersion: facts.version ?? '', deployment: facts.deployment ?? 'unknown', interface: facts.interface ?? 'unknown' }
  const value = (k: keyof typeof detected) => manual[k] ?? detected[k]
  const edit = (k: keyof typeof detected) => (e: { target: { value: string } }) => setManual((m) => ({ ...m, [k]: e.target.value }))
  const autoFilled = (Object.keys(detected) as (keyof typeof detected)[]).some((k) => manual[k] === undefined && detected[k] !== '' && detected[k] !== 'unknown')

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

  // Live AI analysis (spec §14): once per distinct text, after a longer pause. Results are cached by
  // text so returning to an analyzed text never re-runs it, and only the current text's response is shown.
  const [analysis, setAnalysis] = useState<AnalysisState>({ status: 'idle' })
  const results = useRef(new Map<string, AnalysisState>())
  const inFlight = useRef(new Set<string>())
  const current = useRef('')
  useEffect(() => {
    const key = text.trim()
    current.current = key
    if (key.length < ANALYZE_MIN_CHARS) return setAnalysis({ status: 'idle' })
    const known = results.current.get(key)
    if (known) return setAnalysis(known)
    if (inFlight.current.has(key)) return setAnalysis({ status: 'loading' })
    const id = setTimeout(async () => {
      inFlight.current.add(key)
      setAnalysis({ status: 'loading' })
      let next: AnalysisState
      try {
        const res = await analyzeTicketAction(key, locale)
        next = res.ok ? { status: 'ready', data: res.analysis, sources: res.sources } : { status: 'failed' }
      } catch {
        next = { status: 'failed' }
      }
      inFlight.current.delete(key)
      results.current.set(key, next)
      if (current.current === key) setAnalysis(next)
    }, ANALYZE_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [text, locale])

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        <div className={field}>
          <label htmlFor="ticket-body">{t('body')}</label>
          <Textarea
            id="ticket-body"
            name="body"
            required
            minLength={10}
            rows={10}
            className="text-base"
            aria-describedby="ticket-body-hint"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <span id="ticket-body-hint" className="text-xs font-normal text-muted">
            {t('bodyHint')}
          </span>
        </div>
        <details className="rounded-md border border-border p-3" open={autoFilled || undefined}>
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{t('more')}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={field}>
              {t('version')}
              <Input
                name="priorityVersion"
                placeholder={t('versionHint')}
                pattern="\d{2}\.\d"
                dir="ltr"
                inputMode="decimal"
                value={value('priorityVersion')}
                onChange={edit('priorityVersion')}
              />
            </label>
            <label className={field}>
              {t('label')}
              <Input name="label" maxLength={80} />
            </label>
            <label className={field}>
              {t('deployment')}
              <select name="deployment" value={value('deployment')} onChange={edit('deployment')} className={select}>
                <option value="unknown">{t('unknown')}</option>
                <option value="cloud">{t('cloud')}</option>
                <option value="onprem">{t('onprem')}</option>
              </select>
            </label>
            <label className={field}>
              {t('interface')}
              <select name="interface" value={value('interface')} onChange={edit('interface')} className={select}>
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
      <AssistPanel text={text} locale={locale} related={related} analysis={analysis} />
    </div>
  )
}
