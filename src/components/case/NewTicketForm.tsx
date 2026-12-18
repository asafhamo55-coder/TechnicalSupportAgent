'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Input } from '@/ui/components/Input'
import { Textarea } from '@/ui/components/Textarea'
import { Alert } from '@/ui/components/Alert'
import { Card } from '@/ui/components/Card'
import { ChevronDown, SendHorizontal, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { claudeUrl } from '@/lib/cases/claude-link'
import { createCaseAction, createCaseForClaudeAction, type CreateCaseState, type ActionResult } from '@/lib/cases/actions'
import { relatedKnowledgeAction } from '@/lib/assist/actions'
import type { RetrievedItem } from '@/lib/knowledge/types'
import { analyzeTicketAction } from '@/lib/assist/analyze-action'
import { saveHintFeedbackAction } from '@/lib/assist/feedback-action'
import { AssistPanel, type AnalysisState } from '@/components/assist/AssistPanel'
import { extractTicketFacts } from '@/lib/assist/facts'
import { PendingAttachments, usePendingAttachments } from '@/components/attachments/PendingAttachments'
import { CustomerMessageComposer } from '@/components/replies/CustomerMessageComposer'
import { SignInExpired } from '@/components/common/SignInExpired'

const SEARCH_DEBOUNCE_MS = 700
const ANALYZE_DEBOUNCE_MS = 1500
const ANALYZE_MIN_CHARS = 40

const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground'
const select =
  'min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * `aiEnabled`: whether live AI analysis is configured (ANTHROPIC_API_KEY on the server). When it is
 * off the panel shows quick hints only, never an "unavailable" notice.
 */
/** What the "Please check" alert names for a failed create: the invalid fields, or the failure code. */
function failureText(res: Exclude<ActionResult, { ok: true }>): string {
  return res.error === 'invalid' ? res.fields.join(', ') : res.error
}

export function NewTicketForm({ locale, aiEnabled = true }: { locale: 'he' | 'en'; aiEnabled?: boolean }) {
  const t = useTranslations('newTicket')
  const [state, action, pending] = useActionState<CreateCaseState, FormData>(createCaseAction, {})
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [opening, setOpening] = useState(false)
  const [claudeError, setClaudeError] = useState<string | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const formFailed = 'ok' in state && !state.ok ? state : null
  const formSignedOut = formFailed?.error === 'auth'
  const formError = formFailed && formFailed.error !== 'auth' ? failureText(formFailed) : null
  // Screenshots picked before the case exists stay in the browser and are uploaded right after the
  // case is created (by either button), before Claude or the case page opens.
  const attachments = usePendingAttachments()
  const [saving, setSaving] = useState(false)

  // Save the case, then point a tab opened during the click (so it isn't popup-blocked) at Claude.
  async function analyzeInClaude() {
    const form = formRef.current
    if (!form || !form.reportValidity()) return
    const tab = window.open('about:blank', '_blank')
    setOpening(true)
    setClaudeError(null)
    setSignedOut(false)
    const res = await createCaseForClaudeAction(new FormData(form))
    if (!res.ok && res.error === 'auth') {
      setOpening(false)
      tab?.close()
      setSignedOut(true)
      return
    }
    if (!res.ok) {
      setOpening(false)
      tab?.close()
      setClaudeError(failureText(res))
      return
    }
    const uploaded = await attachments.uploadAll(res.caseId)
    setOpening(false)
    if (tab) tab.location.href = claudeUrl(res.caseId, res.locale, uploaded)
    router.push(`/${res.locale}/cases/${res.caseId}`)
  }

  // "Create case" with screenshots: same as the plain form action, plus the uploads before redirecting.
  async function createWithAttachments(e: React.FormEvent<HTMLFormElement>) {
    if (attachments.items.length === 0) return // plain server action + redirect
    e.preventDefault()
    setSaving(true)
    setClaudeError(null)
    setSignedOut(false)
    const res = await createCaseForClaudeAction(new FormData(e.currentTarget))
    if (!res.ok && res.error === 'auth') {
      setSaving(false)
      setSignedOut(true)
      return
    }
    if (!res.ok) {
      setSaving(false)
      setClaudeError(failureText(res))
      return
    }
    await attachments.uploadAll(res.caseId)
    router.push(`/${res.locale}/cases/${res.caseId}`)
  }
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
      const res = await relatedKnowledgeAction(text)
      if (!live) return
      if (res.ok) setRelated(res.items)
      else if (res.error === 'auth') setSignedOut(true)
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
    if (!aiEnabled) return setAnalysis({ status: 'off' })
    const known = results.current.get(key)
    if (known) return setAnalysis(known)
    if (inFlight.current.has(key)) return setAnalysis({ status: 'loading' })
    const id = setTimeout(async () => {
      inFlight.current.add(key)
      setAnalysis({ status: 'loading' })
      let next: AnalysisState
      try {
        const res = await analyzeTicketAction({ text: key, locale })
        if (!res.ok && res.error === 'auth') {
          // Expired session: show the sign-in-again prompt and don't cache, so the same text re-runs
          // once the user is back. "AI is off" is known up front from `aiEnabled`.
          inFlight.current.delete(key)
          setSignedOut(true)
          if (current.current === key) setAnalysis({ status: 'idle' })
          return
        }
        next = res.ok ? { status: 'ready', data: res.analysis, sources: res.sources } : { status: 'failed' }
      } catch {
        next = { status: 'failed' }
      }
      inFlight.current.delete(key)
      results.current.set(key, next)
      if (current.current === key) setAnalysis(next)
    }, ANALYZE_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [text, locale, aiEnabled])

  return (
    // Desktop: ticket box and guidance side by side, the guidance column sticky under the app header
    // with its own scroll so it stays beside the text being typed. The two columns have their own grid:
    // a sticky element is confined to its parent, so the composer (outside that grid, in normal flow
    // below it) can never scroll under or over the sticky column. Phone: one column, nothing sticky.
    <div className="flex flex-col gap-6 lg:gap-8">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-8">
        <form ref={formRef} action={action} onSubmit={createWithAttachments} className="flex min-w-0 flex-col gap-4">
          <input type="hidden" name="locale" value={locale} />
          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="ticket-body" className="text-base font-semibold text-foreground">
                {t('body')}
              </label>
              <Textarea
                id="ticket-body"
                name="body"
                required
                minLength={10}
                rows={10}
                dir="auto"
                className="min-h-40 text-base leading-relaxed max-sm:h-44 sm:min-h-56"
                aria-describedby="ticket-body-hint"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <span id="ticket-body-hint" className="text-sm text-muted">
                {t('bodyHint')}
              </span>
            </div>
            <PendingAttachments state={attachments} disabled={pending || opening || saving} />
            <details className="group rounded-lg border border-border bg-subtle/50" open={autoFilled || undefined}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span className="flex flex-col py-2 sm:flex-row sm:items-center sm:gap-2">
                  {t('more')}
                  {autoFilled && <span className="text-xs font-normal text-muted">{t('autoFilled')}</span>}
                </span>
                <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-3 px-3 pb-3 pt-1 sm:grid-cols-2">
                <label className={field}>
                  {t('version')}
                  <Input
                    name="priorityVersion"
                    placeholder={t('versionHint')}
                    pattern="\d{2}\.\d"
                    dir="ltr"
                    inputMode="decimal"
                    className="min-h-11"
                    value={value('priorityVersion')}
                    onChange={edit('priorityVersion')}
                  />
                </label>
                <label className={field}>
                  {t('label')}
                  <Input name="label" maxLength={80} className="min-h-11" />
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
            {(formError || claudeError) && <Alert variant="error">{t('invalid', { fields: formError ?? claudeError ?? '' })}</Alert>}
            {(formSignedOut || signedOut) && <SignInExpired />}
            {/* The hint belongs to "Analyze in Claude" only: it sits right under that button and is its
                accessible description. "Create case" stays the primary action, last in reading order. */}
            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-start sm:justify-end">
              <div className="flex flex-col gap-1.5 sm:max-w-xs">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={pending || opening || saving}
                  loading={opening}
                  icon={<Sparkles />}
                  onClick={analyzeInClaude}
                  aria-describedby="analyze-in-claude-hint"
                >
                  {t('analyzeInClaude')}
                </Button>
                <span id="analyze-in-claude-hint" className="text-xs leading-5 text-muted sm:text-center">
                  {t('submitHint')}
                </span>
              </div>
              <Button type="submit" size="lg" disabled={pending || opening || saving} loading={pending || saving} icon={<SendHorizontal className="rtl:-scale-x-100" />}>
                {t('submit')}
              </Button>
            </div>
          </Card>
        </form>
        <AssistPanel
          text={text}
          locale={locale}
          related={related}
          analysis={analysis}
          onAnalyzeInClaude={analyzeInClaude}
          onHintFeedback={saveHintFeedbackAction}
          analyzingInClaude={opening}
          scrolls
          className="lg:sticky lg:top-below-header lg:z-sticky lg:max-h-below-header lg:overflow-y-auto lg:overscroll-contain"
        />
      </div>
      {/* Full width under both columns, in normal flow: answer the customer straight away, before the case is saved. */}
      {text.trim().length >= ANALYZE_MIN_CHARS ? (
        <div data-testid="customer-composer">
          <CustomerMessageComposer context={{ ticketText: text }} initialType="ack_questions" />
        </div>
      ) : null}
    </div>
  )
}
