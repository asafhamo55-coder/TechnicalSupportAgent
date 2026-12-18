import { MAX_WORDS, wordCount } from './style'
import { hasSourcesBlock } from './sources'

/**
 * A quick self-check shown beside the message, by simple rules (no AI). It is a nudge, not a gate:
 * every item can be fixed by editing the text.
 */
export type CheckId = 'issue' | 'nextStep' | 'timeline' | 'short' | 'noPlaceholders' | 'calm' | 'sources'
export type Check = { id: CheckId; ok: boolean }

const ABOUT = /\b(about|regarding|re:|following up on)\b|בנושא|לגבי|בעניין|בהמשך ל/i
const NUMBERED = /^\s*\d+[.)]\s+\S/m
const REQUEST = /\?|\b(please|could you|can you|reply|let us know|confirm|send us|nothing you need to do|no action is needed)\b|אין צורך|נשמח|אנא|בבקשה|תוכלו|להשיב|לאשר|שלחו/i
const TIMELINE =
  /\b(today|tomorrow|tonight|this (morning|afternoon|week)|business days?|working days?|within|hours?|minutes?|by (the end of )?(today|tomorrow|monday|tuesday|wednesday|thursday|friday|sunday))\b|היום|מחר|ימי עבודה|יום עבודה|בתוך|(?:^|\s)תוך |שעות|שעה|דקות|עד סוף|השבוע/i
const PLACEHOLDER = /\[[^\]\n]*\]|\{[^}\n]*\}|\bTODO\b|\bXXX\b/
const APOLOGY = /\b(sorry|apologi[sz]e\w*|apologies|unfortunately)\b|מצטערי?ם?|מצטערת|מתנצלי?ם?|מתנצלת|סליחה|לצערנו|למרבה הצער/gi

/** `sourcesAvailable`: there are official sources the customer could be given; then the message should carry them. */
export function checkMessage(text: string, opts: { topic?: string; sourcesAvailable?: boolean } = {}): Check[] {
  const t = text.trim()
  const topic = opts.topic?.trim().toLowerCase()
  return [
    { id: 'issue', ok: Boolean(t) && (topic ? t.toLowerCase().includes(topic) : ABOUT.test(t)) },
    { id: 'nextStep', ok: NUMBERED.test(t) || REQUEST.test(t) },
    { id: 'timeline', ok: TIMELINE.test(t) },
    { id: 'short', ok: Boolean(t) && wordCount(t) <= MAX_WORDS },
    { id: 'noPlaceholders', ok: !PLACEHOLDER.test(t) },
    { id: 'calm', ok: (t.match(APOLOGY) ?? []).length <= 1 },
    ...(opts.sourcesAvailable ? [{ id: 'sources' as const, ok: hasSourcesBlock(t) }] : []),
  ]
}
