'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { CircleCheck, CircleDashed, MessageSquareText, RotateCcw, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Checkbox } from '@/ui/components/Choice'
import { Input } from '@/ui/components/Input'
import { cn } from '@/ui/lib/cn'
import { BidiText } from '@/components/common/BidiText'
import { CopyButton } from '@/components/common/CopyButton'
import { ReplyLinksChip } from './ReplyLinksChip'
import { AnswerSourcesPanel } from './AnswerSourcesPanel'
import { checkMessage } from '@/lib/replies/checklist'
import { composeMessage, defaultLanguage, defaultTopic, type CaseContext } from '@/lib/replies/compose'
import { FOLLOW_UPS, REPLY_LANGUAGES, wordCount, type FollowUp, type ReplyLanguage } from '@/lib/replies/style'
import { MESSAGE_TYPES, type MessageType } from '@/lib/replies/templates'

const NAME_KEY = 'replies.customerName:'

const select =
  'min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-base text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * One place to write to the customer, on the case page and the new-ticket page. Builds a message from
 * the style-guide templates and the case's facts (area, questions, fix steps, Claude's reply), in the
 * ticket's language. Works without Claude or any API. The customer's name stays in this browser only.
 */
export function CustomerMessageComposer({
  context,
  initialType = 'ack_questions',
  storageKey,
  className,
}: {
  context: CaseContext
  initialType?: MessageType
  /** Per-case key for remembering the customer's name in this browser tab (sessionStorage only). */
  storageKey?: string
  className?: string
}) {
  const t = useTranslations('replies')
  const uid = useId()
  const ticketLang = defaultLanguage(context)
  const [chosenLang, setLang] = useState<ReplyLanguage | null>(null)
  const lang = chosenLang ?? ticketLang
  const [type, setType] = useState<MessageType>(initialType)
  const [name, setName] = useState('')
  const [topics, setTopics] = useState<Partial<Record<ReplyLanguage, string>>>({})
  const [followUp, setFollowUp] = useState<FollowUp>('one_day')
  // Edits are kept per type and language, so switching back and forth never loses typed text.
  const [edits, setEdits] = useState<Record<string, string>>({})
  // "Add sources" is on by default for the fix, where customers most often ask where it comes from.
  const [sourcesByType, setSourcesByType] = useState<Partial<Record<MessageType, boolean>>>({})
  const withSources = sourcesByType[type] ?? type === 'fix'
  const explained = Boolean(context.diagnosis?.explain)

  // The name is personal data: kept in this tab only (never sent to the server or the database).
  useEffect(() => {
    if (!storageKey) return
    try {
      const saved = sessionStorage.getItem(NAME_KEY + storageKey)
      if (saved) setName(saved)
    } catch {
      /* storage unavailable: the field simply starts empty */
    }
  }, [storageKey])
  const changeName = (v: string) => {
    setName(v)
    if (!storageKey) return
    try {
      if (v.trim()) sessionStorage.setItem(NAME_KEY + storageKey, v)
      else sessionStorage.removeItem(NAME_KEY + storageKey)
    } catch {
      /* ignore */
    }
  }

  const topic = topics[lang] ?? defaultTopic(context, lang)
  const composed = useMemo(
    () => composeMessage(context, { type, lang, name, topic, followUp, withSources }),
    [context, type, lang, name, topic, followUp, withSources],
  )
  const key = `${type}:${lang}:${withSources ? 'src' : ''}`
  const text = edits[key] ?? composed.text
  const edited = edits[key] !== undefined && edits[key] !== composed.text
  const checks = checkMessage(text, { topic, sourcesAvailable: composed.shareableCount > 0 })
  const words = wordCount(text)

  return (
    <Card role="region" aria-labelledby={`${uid}-heading`} className={cn('flex flex-col gap-4 p-4 sm:p-5', className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 id={`${uid}-heading`} className="flex items-center gap-2 text-base font-semibold text-foreground">
          <MessageSquareText aria-hidden className="size-5 text-primary" />
          {t('heading')}
        </h3>
        <p className="text-sm text-muted">
          <BidiText text={t('hint')} />
        </p>
      </div>

      <Segmented
        name={`${uid}-lang`}
        legend={t('language')}
        value={lang}
        onChange={(v) => setLang(v as ReplyLanguage)}
        options={REPLY_LANGUAGES.map((l) => ({
          value: l,
          label: (
            <>
              <bdi lang={l} dir={l === 'he' ? 'rtl' : 'ltr'}>
                {t(`languageName.${l}`)}
              </bdi>
              {l === ticketLang ? <span className="text-xs font-normal opacity-75"> · {t('ticketLanguage')}</span> : null}
            </>
          ),
        }))}
        className="grid-cols-2 sm:w-fit"
      />

      <Segmented
        name={`${uid}-type`}
        legend={t('type')}
        value={type}
        onChange={(v) => setType(v as MessageType)}
        options={MESSAGE_TYPES.map((m) => ({ value: m, label: <BidiText text={t(`types.${m}`)} /> }))}
        className="grid-cols-2 sm:grid-cols-4"
        hint={<BidiText text={t(`typeHints.${type}`)} />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground">
          {t('name')}
          <Input
            value={name}
            onChange={(e) => changeName(e.target.value)}
            autoComplete="off"
            dir="auto"
            maxLength={40}
            className="min-h-11"
            aria-describedby={`${uid}-name-hint`}
          />
          <span id={`${uid}-name-hint`} className="text-xs font-normal text-muted">
            {t('nameHint')}
          </span>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground">
          {t('topic')}
          <Input
            value={topic}
            onChange={(e) => setTopics((m) => ({ ...m, [lang]: e.target.value }))}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            lang={lang}
            maxLength={80}
            className="min-h-11"
            aria-describedby={`${uid}-topic-hint`}
          />
          <span id={`${uid}-topic-hint`} className="text-xs font-normal text-muted">
            {t('topicHint')}
          </span>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground">
          {t('followUp')}
          <select value={followUp} onChange={(e) => setFollowUp(e.target.value as FollowUp)} className={select}>
            {FOLLOW_UPS.map((f) => (
              <option key={f} value={f}>
                {t(`followUps.${f}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {explained ? (
        <Checkbox
          checked={withSources}
          onChange={(e) => setSourcesByType((m) => ({ ...m, [type]: e.target.checked }))}
          label={t('addSources')}
          description={<BidiText text={composed.shareableCount > 0 ? t('addSourcesHint') : t('noShareable')} />}
        />
      ) : null}

      {composed.fromClaude && !edited ? (
        <p className="flex items-center gap-1.5 text-sm text-foreground-secondary">
          <Sparkles aria-hidden className="size-4 shrink-0 text-accent" />
          <span>
            <BidiText text={t('fromClaude')} />
          </span>
        </p>
      ) : null}
      {composed.stepsMissing && !edited ? <p className="rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-foreground"><BidiText text={t('stepsMissing')} /></p> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={`${uid}-text`} className="sr-only">
            {t('message')}
          </label>
          <textarea
            id={`${uid}-text`}
            value={text}
            onChange={(e) => setEdits((m) => ({ ...m, [key]: e.target.value }))}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            lang={lang}
            rows={12}
            className="min-h-64 w-full resize-y rounded-lg border border-input bg-surface p-3 text-base leading-7 text-foreground shadow-xs [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="num text-sm text-muted" aria-live="polite">
              {t('count', { chars: text.length, words })}
              {edited ? ` · ${t('edited')}` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {edited ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw />}
                  onClick={() =>
                    setEdits((m) => {
                      const rest = { ...m }
                      delete rest[key]
                      return rest
                    })
                  }
                >
                  {t('rebuild')}
                </Button>
              ) : null}
              {/* Any link in the message is shown by host before it is copied to a customer. */}
              <ReplyLinksChip text={text} />
              <CopyButton text={text} label={t('copy')} variant="secondary" />
            </div>
          </div>
        </div>
        <section aria-labelledby={`${uid}-checks`} className="flex flex-col gap-2 rounded-lg bg-subtle/60 p-3">
          <h4 id={`${uid}-checks`} className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            {t('checklist')}
          </h4>
          <ul className="flex flex-col gap-1.5">
            {checks.map((c) => (
              <li key={c.id} className={cn('flex items-start gap-2 text-sm', c.ok ? 'text-foreground' : 'text-warning')}>
                {c.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0" />}
                <span>
                  {t(`checks.${c.id}`)}
                  <span className="sr-only"> ({c.ok ? t('checkOk') : t('checkMissing')})</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            <BidiText text={t('styleGuide')} />
          </p>
        </section>
      </div>
      {explained ? <AnswerSourcesPanel sources={composed.sources} unsourced={composed.unsourced} /> : null}
    </Card>
  )
}

/** Pill switcher built on native radios: keyboard and screen-reader behaviour come from the browser. */
function Segmented({
  name,
  legend,
  value,
  onChange,
  options,
  className,
  hint,
}: {
  name: string
  legend: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: React.ReactNode }[]
  className?: string
  hint?: React.ReactNode
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-foreground">{legend}</legend>
      <div className={cn('grid gap-1 rounded-xl bg-subtle p-1', className)}>
        {options.map((o) => (
          <label key={o.value} className="relative">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-medium text-foreground-secondary transition-colors hover:text-foreground peer-checked:bg-surface peer-checked:text-foreground peer-checked:shadow-xs peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </fieldset>
  )
}
