import { expect, test } from 'vitest'
import { classify, detectCategories } from './detect'

test('English email ticket with SMTP error', () => {
  expect(detectCategories('Invoices stopped sending by mail, error 535 5.7.3')[0]).toBe('email')
})

test('Hebrew email ticket', () => {
  expect(detectCategories('המיילים לא נשלחים מפריוריטי מאז יום שני')[0]).toBe('email')
})

test('Hebrew TTS ticket', () => {
  expect(detectCategories('ה-TTS לא מריץ משימות מתוזמנות')[0]).toBe('tts')
})

test('printing and Word templates', () => {
  expect(detectCategories('The Word template for the invoice printout is missing the logo')[0]).toBe('printing')
})

test('login and license messages', () => {
  expect(detectCategories('Users get "Too many concurrent users or license expired" at login')).toEqual(expect.arrayContaining(['licensing']))
})

test('Israeli tax authority allocation number', () => {
  expect(detectCategories('שגיאה 406 בבקשת מספר הקצאה מרשות המסים')[0]).toBe('tax_authority')
})

test('no match returns empty and short text returns empty', () => {
  expect(detectCategories('hello there, something is weird')).toEqual([])
  expect(detectCategories('mail')).toEqual([])
})

test('returns at most two categories, strongest first', () => {
  const r = detectCategories('After the upgrade to 25.1 the TTS stopped sending emails via SMTP')
  expect(r.length).toBeLessThanOrEqual(2)
  expect(r).toContain('email')
})

const JOURNAL = "Our monthly journal entry import from the payroll system fails. The interface report shows errors only on about 40 of 900 lines. The file looks identical to last month's. Error mentions transaction date. 25.1 cloud."

test('"interface report" / "error report" is not the Reports area', () => {
  expect(detectCategories(JOURNAL)).toEqual(['interfaces'])
  expect(detectCategories('דוח שגיאות הטעינה מציג שגיאה בקליטת קובץ')).toEqual(['interfaces'])
})

// --- classify: evidence-weighted primary/secondary with confidence (docs/test-tickets.md) ---

const T = {
  1: 'היי, מאז הבוקר כל החשבוניות שאנחנו שולחים ללקוחות מפריוריטי לא יוצאות. מקבלים הודעה: "535 5.7.3 Authentication unsuccessful". לא שינינו כלום אצלנו. גרסה 25.1 בענן. זה קורה לכל המשתמשים. דחוף, סוף חודש!',
  2: "Since yesterday some users can send documents by mail and some can't. The ones who can't see nothing at all, no error. We set up Outlook on the new laptops last week because a consultant said it's better. Priority 24.1 on-prem, Windows client.",
  3: 'אחרי השדרוג לגרסה 25.0 בשבוע שעבר, המשימות המתוזמנות הפסיקו לרוץ. השירות TTS מופיע כ-Running ב-Services אבל שום דבר לא קורה. גם המיילים האוטומטיים ללקוחות על חובות לא יוצאים. התקנה מקומית.',
  4: 'The customer invoice printout via Word template suddenly shows an empty box where our logo used to be, and the VAT line is missing. HTML printout looks fine. We renamed a few fields in the invoice form last month. Version 23.1.',
  5: 'משתמשים מקבלים בכניסה: "Too many concurrent users or license expired". אבל יש לנו 25 רישיונות ומחוברים רק 12. חלק מהמשתמשים עובדים גם מהמובייל. Web interface.',
  6: 'לא מצליחים לקבל מספרי הקצאה לחשבוניות מעל הסף. מקבלים שגיאה 406 מרשות המסים. בחודש שעבר זה עבד. ההרשאה חוברה לפני כמה חודשים. גרסה 24.1.',
  7: JOURNAL,
  8: 'Our e-commerce integration started failing tonight. First we got HTTP 429, then 401 for every call. We use basic auth with the API user. Nothing changed on our side. Priority cloud 26.1.',
  9: 'הדוח "יתרות לקוחות" נתקע כבר שבוע, לפעמים 10 דקות ואז נופל. לפני זה לקח חצי דקה. רק אצל ההנהלה, שמריצים על כל השנים. ענן.',
  10: "A new warehouse user can open Purchase Orders but the order lines are empty for her, while her manager sees them. She was copied from another user's privileges. 24.0.",
  11: 'Fwd: Fwd: urgent\nשלום רב, ראו למטה.\nבברכה, דני 050-1234567 dani@example.co.il\n-----\nקיבלנו 80040e14 when running the backup report הלילה.\nהודעה זו חסויה ומיועדת לנמען בלבד.',
  12: 'Priority is not working well since the update. Please fix ASAP.',
} as const

// [primary, secondary]; undefined secondary = not asserted.
const EXPECTED: Record<number, [string, string | null | undefined]> = {
  1: ['email', null],
  2: ['email', null],
  3: ['tts', 'email'],
  4: ['printing', null],
  5: ['licensing', undefined],
  6: ['tax_authority', null],
  7: ['interfaces', null],
  8: ['api', null],
  9: ['performance', undefined],
  10: ['privileges', null],
  11: ['database', undefined],
}

test.each(Object.entries(EXPECTED))('test ticket #%s: expected primary (and secondary)', (n, [primary, secondary]) => {
  const c = classify(T[Number(n) as keyof typeof T])
  expect(c.primary).toBe(primary)
  if (secondary !== undefined) expect(c.secondary).toBe(secondary)
  expect(c.confidence).not.toBe('low')
  expect(c.evidence.length).toBeGreaterThan(0)
  expect(c.evidence.length).toBeLessThanOrEqual(5)
})

test('evidence is verbatim phrases from the ticket', () => {
  for (const text of Object.values(T)) for (const e of classify(text).evidence) expect(text).toContain(e)
  expect(classify(T[1]).evidence).toEqual(expect.arrayContaining(['535 5.7.3']))
})

test('#12 vague ticket: no primary or low confidence', () => {
  const c = classify(T[12])
  expect(c.primary === null || c.confidence === 'low').toBe(true)
})

test('clear, specific tickets are high confidence', () => {
  for (const n of [1, 3, 6, 7, 8] as const) expect(classify(T[n]).confidence).toBe('high')
})

test('one weak domain word is low confidence', () => {
  expect(classify('המיילים לא נשלחים מפריוריטי מאז יום שני')).toMatchObject({ primary: 'email', confidence: 'low' })
})

test('compound phrases suppress their single tokens', () => {
  // "web interface" / "Windows client" / "התקנה מקומית" describe the environment, not the Interfaces or Installation area.
  expect(classify('The invoice printout is missing the logo. Web interface, Windows client, on-prem.').secondary).toBeNull()
  expect(classify('המיילים לא יוצאים. התקנה מקומית.').secondary).toBeNull()
  // The tax-authority link ("ההרשאה חוברה") is not a Privileges problem.
  expect(classify(T[6]).secondary).not.toBe('privileges')
  // "payroll" is not Payments; "interface report" is not Reports.
  expect(classify(T[7]).secondary).toBeNull()
})

test('short or empty text: no primary', () => {
  expect(classify('mail')).toEqual({ primary: null, secondary: null, confidence: 'low', evidence: [] })
  expect(classify('hello there, something is weird').primary).toBeNull()
})

test('detectCategories is primary then secondary from classify', () => {
  expect(detectCategories(T[3])).toEqual(['tts', 'email'])
  expect(detectCategories(T[7])).toEqual(['interfaces'])
  const c = classify(T[12])
  expect(detectCategories(T[12])).toEqual([c.primary, c.secondary].filter(Boolean))
})
