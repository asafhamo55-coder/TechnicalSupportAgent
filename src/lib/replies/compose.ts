import type { Diagnosis, TaxonomyKey } from '@/lib/ai/schemas'
import { isTaxonomyKey } from '@/lib/ai/schemas'
import { assess } from '@/lib/assist/detect'
import { extractTicketFacts } from '@/lib/assist/facts'
import { getGuidance } from '@/lib/assist/guidance'
import { ticketLanguage, type FollowUp, type ReplyLanguage } from './style'
import { areaText, buildMessage, personalizeDraft, type FixStep, type MessageType } from './templates'
import { answerSources, insertSourcesBlock, sourcesBlock, unsourcedSteps, type AnswerSource, type SourceItem } from './sources'

/** What the composer knows about the case. Nothing here is sent anywhere. */
export type CaseContext = {
  ticketText: string
  /** The case's area when known (saved category or Claude's); otherwise detected from the text. */
  area?: string | null
  diagnosis?: Diagnosis | null
  /** The language Claude wrote the diagnosis in (the case's UI locale); its steps are usable only in it. */
  diagnosisLanguage?: ReplyLanguage
  /** The knowledge items the diagnosis cites (for the "Sources" block and the sources panel). */
  sources?: SourceItem[]
}

export type ComposeOptions = {
  type: MessageType
  lang: ReplyLanguage
  name?: string
  /** The issue in the customer's words; defaults to the area's wording. */
  topic?: string
  followUp?: FollowUp
  /** Append a "Sources:" block with the official sources (never community or internal ones). */
  withSources?: boolean
}

export type Composed = {
  text: string
  /** The message is Claude's ready reply (personalised), not a template. */
  fromClaude: boolean
  /** A fix message without steps in this language: it carries a placeholder to fill in. */
  stepsMissing: boolean
  /** Every source behind the answer, shareable or not (for the technician's panel). */
  sources: AnswerSource[]
  /** 1-based fix steps with no source at all. */
  unsourced: number[]
  /** Official sources that may go into the message. */
  shareableCount: number
}

/** 'he' / 'en' from a language code such as "he", "he-IL", "iw" or "en-US"; null for anything else. */
export function normalizeLanguage(code: string | undefined | null): ReplyLanguage | null {
  const c = (code ?? '').trim().toLowerCase()
  if (c.startsWith('he') || c.startsWith('iw') || c === 'hebrew' || c === 'עברית') return 'he'
  if (c.startsWith('en') || c === 'english') return 'en'
  return null
}

export function caseArea(ctx: CaseContext): TaxonomyKey | null {
  const saved = ctx.diagnosis?.category ?? ctx.area
  if (saved && isTaxonomyKey(saved) && saved !== 'other') return saved
  const a = assess(ctx.ticketText)
  return a.confident && a.primary ? a.primary : null
}

export function defaultTopic(ctx: CaseContext, lang: ReplyLanguage): string {
  return areaText(caseArea(ctx), lang)?.topic ?? ''
}

/** The language to write in by default: the ticket's, not the UI's. */
export function defaultLanguage(ctx: CaseContext): ReplyLanguage {
  if (ctx.ticketText.trim()) return ticketLanguage(ctx.ticketText)
  const d = ctx.diagnosis
  if (d?.explain) return normalizeLanguage(d.explain.customerReply.language) ?? ctx.diagnosisLanguage ?? 'he'
  if (d?.customerReplyDraft?.trim()) return ticketLanguage(d.customerReplyDraft)
  return ctx.diagnosisLanguage ?? 'he'
}

/** Claude's ready reply in this language, if it wrote one. */
export function claudeReply(diagnosis: Diagnosis | null | undefined, lang: ReplyLanguage): string | null {
  if (!diagnosis) return null
  const ex = diagnosis.explain
  if (ex) {
    for (const r of [ex.customerReply, ex.customerReplyAlt]) {
      if (r && normalizeLanguage(r.language) === lang && r.text.trim()) return r.text.trim()
    }
    return null
  }
  const legacy = diagnosis.customerReplyDraft?.trim()
  return legacy && ticketLanguage(legacy) === lang ? legacy : null
}

function firstSentence(text: string): string {
  const m = text.trim().match(/^[\s\S]*?[.!?](?=\s|$)/)
  return (m ? m[0] : text).trim()
}

function sameLanguage(ctx: CaseContext, lang: ReplyLanguage): boolean {
  return (ctx.diagnosisLanguage ?? null) === lang
}

/** Missing information, in customer wording, in the message language. */
export function caseQuestions(ctx: CaseContext, lang: ReplyLanguage): string[] {
  const need = ctx.diagnosis?.needFromCustomer ?? []
  if (need.length > 0 && sameLanguage(ctx, lang)) return need.map((n) => n.question)
  const area = caseArea(ctx)
  const facts = extractTicketFacts(ctx.ticketText)
  // The ticket's own "missing details" list is written in the ticket's language; in a message in the
  // other language, use the area's questions instead of mixing languages.
  const ownList = ctx.ticketText.trim() && ticketLanguage(ctx.ticketText) === lang
  return getGuidance(area ? [area] : [], lang, ownList ? facts : { ...facts, missingInfo: [] }).questions
}

export function caseSteps(ctx: CaseContext, lang: ReplyLanguage): FixStep[] {
  if (!sameLanguage(ctx, lang)) return []
  const walk = ctx.diagnosis?.explain?.fixWalkthrough ?? []
  if (walk.length > 0) return walk.map((s) => ({ action: s.action, expect: s.expect }))
  return (ctx.diagnosis?.customerSteps ?? []).map((action) => ({ action }))
}

export function composeMessage(ctx: CaseContext, opts: ComposeOptions): Composed {
  const sources = answerSources(ctx.diagnosis, ctx.sources ?? [])
  const extra = { sources, unsourced: unsourcedSteps(ctx.diagnosis, ctx.sources ?? []), shareableCount: sources.filter((s) => s.shareable && s.url).length }
  const base = baseMessage(ctx, opts)
  const text = opts.withSources ? insertSourcesBlock(base.text, sourcesBlock(sources, opts.lang)) : base.text
  return { ...base, text, ...extra }
}

function baseMessage(ctx: CaseContext, opts: ComposeOptions): { text: string; fromClaude: boolean; stepsMissing: boolean } {
  const { type, lang } = opts
  const area = areaText(caseArea(ctx), lang)
  const topic = opts.topic ?? area?.topic ?? ''
  if (type === 'fix') {
    const ready = claudeReply(ctx.diagnosis, lang)
    if (ready) return { text: personalizeDraft(ready, lang, opts.name), fromClaude: true, stepsMissing: false }
  }
  const explain = sameLanguage(ctx, lang) ? ctx.diagnosis?.explain : undefined
  const steps = type === 'fix' ? caseSteps(ctx, lang) : []
  const text = buildMessage(type, lang, {
    name: opts.name,
    topic,
    checking: area?.checking,
    followUp: opts.followUp,
    questions: type === 'ack_questions' ? caseQuestions(ctx, lang) : [],
    steps,
    summary: type === 'fix' && explain ? firstSentence(explain.plainWords) : undefined,
    howToKnow: type === 'fix' || type === 'closing' ? explain?.howToKnowItWorked : undefined,
    confident: explain?.confidence === 'high',
  })
  return { text, fromClaude: false, stepsMissing: type === 'fix' && steps.length === 0 }
}
