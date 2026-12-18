import { expect, test } from 'vitest'
import { checkMessage, type CheckId } from './checklist'

const ok = (text: string, topic?: string) => Object.fromEntries(checkMessage(text, { topic }).map((c) => [c.id, c.ok])) as Record<CheckId, boolean>

test('names the issue: the topic when known, otherwise an "about / בנושא" phrase', () => {
  expect(ok('Thank you for contacting us about designing screens.', 'designing screens').issue).toBe(true)
  expect(ok('Thank you for contacting us.', 'designing screens').issue).toBe(false)
  expect(ok('Regarding your request: done.').issue).toBe(true)
  expect(ok('תודה על הפנייה בנושא עיצוב מסכים.').issue).toBe(true)
  expect(ok('תודה על הפנייה.').issue).toBe(false)
  expect(ok('').issue).toBe(false)
})

test('clear next step: numbered steps, a question, or a request', () => {
  expect(ok('1. Open the screen').nextStep).toBe(true)
  expect(ok('Which screen is it?').nextStep).toBe(true)
  expect(ok('Please confirm it works.').nextStep).toBe(true)
  expect(ok("There's nothing you need to do in the meantime.").nextStep).toBe(true)
  expect(ok('נשמח אם תוכלו לאשר.').nextStep).toBe(true)
  expect(ok('We are working on it.').nextStep).toBe(false)
})

test('timeline: says when, in either language', () => {
  expect(ok('We will get back to you within one business day.').timeline).toBe(true)
  expect(ok('We will update you by the end of today.').timeline).toBe(true)
  expect(ok('נחזור אליכם בתוך יום עבודה אחד.').timeline).toBe(true)
  expect(ok('נעדכן עד סוף היום.').timeline).toBe(true)
  expect(ok('We will get back to you soon.').timeline).toBe(false)
  // "מתוך" (out of) is not a timeline.
  expect(ok('40 מתוך 900 שורות נכשלו.').timeline).toBe(false)
})

test('short: 150 words or less', () => {
  expect(ok(Array(150).fill('word').join(' ')).short).toBe(true)
  expect(ok(Array(151).fill('word').join(' ')).short).toBe(false)
  expect(ok('').short).toBe(false)
})

test('no placeholders left', () => {
  expect(ok('1. [Write the first step]').noPlaceholders).toBe(false)
  expect(ok('Hi {name},').noPlaceholders).toBe(false)
  expect(ok('Open the "Customers" screen (Sales > Customers).').noPlaceholders).toBe(true)
})

test('calm: at most one apology', () => {
  expect(ok('Sorry for the wait. We found it.').calm).toBe(true)
  expect(ok('Sorry for the wait. Unfortunately it failed. We apologize.').calm).toBe(false)
  expect(ok('מצטערים על העיכוב. לצערנו זה נכשל.').calm).toBe(false)
})
