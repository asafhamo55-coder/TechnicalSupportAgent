import { describe, expect, test } from 'vitest'
import { TAXONOMY } from '@/lib/ai/schemas'
import { checkMessage } from './checklist'
import { MAX_QUESTIONS, REPLY_LANGUAGES, greeting, ticketLanguage, wordCount } from './style'
import { AREA_TEXT, MESSAGE_TYPES, areaText, buildMessage, personalizeDraft, toCustomerQuestion, type MessageFacts } from './templates'

const facts: Record<'he' | 'en', MessageFacts> = {
  en: {
    topic: 'designing screens',
    checking: "the user's design privileges and the screen's settings",
    questions: ['Which screen, and what exactly do you want to change on it?', 'Did the user log out and back in after the change?'],
    steps: [
      { action: 'Open the screen "User System Privileges" and pick the user.', expect: 'The user line shows their privilege group.' },
      { action: 'In the privilege group, tick "System Design" and save.' },
    ],
    summary: "The user's privilege group overrides the personal design privilege.",
    howToKnow: 'On the customer card you can move or hide a field and save.',
  },
  he: {
    topic: 'עיצוב מסכים',
    checking: 'הרשאות העיצוב של המשתמש והגדרות המסך',
    questions: ['באיזה מסך, ומה בדיוק אתם רוצים לשנות בו?', 'האם המשתמש התנתק והתחבר מחדש אחרי השינוי?'],
    steps: [
      { action: 'פתחו את המסך "הרשאות מערכת למשתמש" ובחרו את המשתמש.', expect: 'מופיעה שורת המשתמש עם קבוצת ההרשאות שלו.' },
      { action: 'בקבוצת ההרשאות, סמנו "עיצוב מערכת" ושמרו.' },
    ],
    summary: 'קבוצת ההרשאות של המשתמש גוברת על הרשאת העיצוב האישית.',
    howToKnow: 'בכרטיס הלקוח אפשר להזיז או להסתיר שדה ולשמור.',
  },
}

const NAME = { he: 'דנה', en: 'Dana' }
const SIGN = { he: 'בברכה,', en: 'Best regards,' }
const OFFER = { he: 'אשמח לעזור', en: 'happy to help' }

describe.each(REPLY_LANGUAGES)('templates in %s', (lang) => {
  describe.each(MESSAGE_TYPES)('%s', (type) => {
    test.each([
      ['with name, with diagnosis facts', NAME[lang], facts[lang] as MessageFacts],
      ['with name, no diagnosis facts', NAME[lang], {} as MessageFacts],
      ['no name, with diagnosis facts', '', facts[lang]],
      ['no name, no diagnosis facts', '', {} as MessageFacts],
    ] as const)('%s', (_label, name, f) => {
      const msg = buildMessage(type, lang, { ...f, name, followUp: 'one_day' })
      // Greeting by name when given, the plain greeting otherwise.
      expect(msg.split('\n')[0]).toBe(greeting(lang, name))
      if (name) expect(msg.split('\n')[0]).toContain(name)
      // Offer to help and a sign-off, no internal leftovers.
      expect(msg).toContain(OFFER[lang])
      expect(msg.trimEnd().endsWith(SIGN[lang])).toBe(true)
      expect(msg).not.toMatch(/undefined|null|\{\w+\}/)
      expect(msg).not.toMatch(/\n{3,}/)
      // Written in the chosen language.
      expect(ticketLanguage(msg)).toBe(lang)
      // A timeline is always there (closing gives the 3-day window).
      const checks = Object.fromEntries(checkMessage(msg, { topic: f.topic }).map((c) => [c.id, c.ok]))
      expect(checks.timeline).toBe(true)
      expect(checks.nextStep).toBe(true)
      expect(checks.calm).toBe(true)
      if (f.topic) expect(checks.issue).toBe(true)
      // A full message with diagnosis facts passes the whole checklist.
      if (f.topic && (type !== 'fix' || f.steps?.length)) expect(Object.values(checks).every(Boolean)).toBe(true)
    })
  })

  test('ack: questions are numbered, one per line, capped', () => {
    const many = Array.from({ length: 8 }, (_, i) => (lang === 'he' ? `שאלה ${i + 1}?` : `Question ${i + 1}?`))
    const msg = buildMessage('ack_questions', lang, { questions: many })
    expect(msg).toContain('1. ')
    expect(msg).toContain(`${MAX_QUESTIONS}. `)
    expect(msg).not.toContain(`${MAX_QUESTIONS + 1}. `)
  })

  test('fix: numbered steps with what to expect; honest when not confirmed', () => {
    const msg = buildMessage('fix', lang, facts[lang])
    expect(msg).toContain(`1. ${facts[lang].steps![0].action}`)
    expect(msg).toContain(facts[lang].steps![0].expect!.slice(1))
    expect(msg).toContain(`2. ${facts[lang].steps![1].action}`)
    expect(msg).toContain(facts[lang].summary!)
    expect(msg).toContain(facts[lang].howToKnow!.slice(1))
    expect(msg).toMatch(lang === 'he' ? /הסיבה הסבירה ביותר/ : /most likely cause/)
    expect(buildMessage('fix', lang, { ...facts[lang], confident: true })).toMatch(lang === 'he' ? /מצאנו את הסיבה\./ : /We found the cause\./)
  })

  test('fix without steps leaves a visible placeholder the checklist flags', () => {
    const msg = buildMessage('fix', lang, { topic: facts[lang].topic })
    expect(checkMessage(msg).find((c) => c.id === 'noPlaceholders')?.ok).toBe(false)
  })

  test('the follow-up time is said in words', () => {
    expect(buildMessage('status_update', lang, { followUp: 'today' })).toContain(lang === 'he' ? 'עד סוף היום' : 'by the end of today')
    expect(buildMessage('status_update', lang, { followUp: 'two_days' })).toContain(lang === 'he' ? 'שני ימי עבודה' : 'two business days')
  })

  test('messages stay short', () => {
    for (const type of MESSAGE_TYPES) expect(wordCount(buildMessage(type, lang, facts[lang]))).toBeLessThanOrEqual(150)
  })
})

test('Hebrew avoids stiff or gendered address and over-apologising', () => {
  for (const type of MESSAGE_TYPES) {
    const msg = buildMessage(type, 'he', facts.he)
    expect(msg).not.toMatch(/(^|\s)(הנך|אתה|לך|תוכל|תוכלי)(?=[\s,.?!]|$)/)
    expect(msg).not.toMatch(/מצטער|מתנצל|לצערנו/)
  }
})

test('every area has wording in both languages', () => {
  for (const key of TAXONOMY) {
    if (key === 'other') {
      expect(areaText(key, 'he')).toBeNull()
      continue
    }
    for (const lang of REPLY_LANGUAGES) {
      expect(AREA_TEXT[key][lang].topic, `${key} ${lang}`).toBeTruthy()
      expect(AREA_TEXT[key][lang].checking, `${key} ${lang}`).toBeTruthy()
    }
  }
})

test('toCustomerQuestion tidies a question for sending', () => {
  expect(toCustomerQuestion('  2. which screen  ', 'en')).toBe('Which screen?')
  expect(toCustomerQuestion('באיזה מסך', 'he')).toBe('באיזה מסך?')
  expect(toCustomerQuestion('Send a screenshot of the message.', 'en')).toBe('Send a screenshot of the message.')
})

describe('personalizeDraft', () => {
  test('swaps a greeting line for the personal one and adds a sign-off', () => {
    expect(personalizeDraft('שלום,\n\nמצאנו את הסיבה.', 'he', 'דנה')).toBe('שלום דנה,\n\nמצאנו את הסיבה.\n\nבברכה,')
    expect(personalizeDraft('Hello,\nWe found the cause.\n\nBest regards,', 'en', 'Dana')).toBe('Hi Dana,\n\nWe found the cause.\n\nBest regards,')
  })

  test('a greeting on the same line as the content keeps the content', () => {
    expect(personalizeDraft('Hi, we found the cause.', 'en', '')).toBe('Hello,\n\nWe found the cause.\n\nBest regards,')
  })

  test('a draft without a greeting gets one', () => {
    expect(personalizeDraft('מצאנו את הסיבה.\n\nתודה,', 'he')).toBe('שלום,\n\nמצאנו את הסיבה.\n\nתודה,')
  })
})

test('ticketLanguage reads Hebrew and English tickets, Latin names inside Hebrew included', () => {
  expect(ticketLanguage('המשתמש לא מצליח לעצב מסכים ב-Priority Web')).toBe('he')
  expect(ticketLanguage('The user cannot design screens in Priority')).toBe('en')
  expect(ticketLanguage('')).toBe('en')
})
