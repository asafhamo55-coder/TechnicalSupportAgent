import type { TaxonomyKey } from '@/lib/ai/schemas'
import { GENERIC_REPRODUCE, GUIDANCE } from './guidance'
import type { DocumentKind, TicketFacts } from './facts'

type Locale = 'he' | 'en'

const DOC: Record<DocumentKind, { en: string; he: string }> = {
  invoice: { en: 'the same invoice', he: 'אותה חשבונית' },
  purchase_order: { en: 'the same purchase order', he: 'אותה הזמנת רכש' },
  sales_order: { en: 'the same sales order', he: 'אותה הזמנת לקוח' },
  delivery_note: { en: 'the same delivery note', he: 'אותה תעודת משלוח' },
  receipt: { en: 'the same receipt', he: 'אותה קבלה' },
  quote: { en: 'the same quote', he: 'אותה הצעת מחיר' },
  journal_entry: { en: 'the same journal entry', he: 'אותה פקודת יומן' },
}
const ANY_DOC = { en: 'the same document', he: 'אותו מסמך' }

const ENV = {
  cloud: { en: "the customer's test environment (or a test company)", he: 'סביבת הבדיקות של הלקוח (או חברת ניסיון)' },
  onprem: { en: "a test company on the customer's server", he: 'חברת ניסיון על השרת של הלקוח' },
  unknown: { en: 'a test company (or carefully, in production)', he: 'חברת ניסיון (או בזהירות, בסביבת הייצור)' },
}
const WHO = {
  one: { en: 'the affected user', he: 'המשתמש שנתקל בבעיה' },
  some: { en: 'one of the affected users', he: 'אחד המשתמשים שנתקלים בבעיה' },
  any: { en: 'any affected user', he: 'משתמש שנתקל בבעיה' },
}

const MAX_STEPS = 5
const MAX_AREA_STEPS = 3
// Area steps that a partial-failure step already covers.
const COVERED_BY_PARTIAL = /single failing line|לשורה הבודדת/

export type ReproducePlan = { setup: string; steps: string[] }

/**
 * Reproduce plan for this ticket. The environment goes in `setup`; step 1 is the most telling action
 * for the issue (isolate a failing vs a working record, the area's key test, …), so it differs per ticket.
 */
export function buildReproduce(categories: TaxonomyKey[], facts: TicketFacts, locale: Locale): ReproducePlan {
  const he = locale === 'he'
  const env = ENV[facts.deployment ?? 'unknown'][locale]
  const who = WHO[facts.scope === 'one' ? 'one' : facts.scope === 'some' ? 'some' : 'any'][locale]
  const version = facts.version ? (he ? ` בגרסה ${facts.version}` : ` on version ${facts.version}`) : ''
  const iface = facts.interface ? (he ? `, בממשק ${facts.interface === 'web' ? 'Web' : 'Windows'}` : `, in the ${facts.interface === 'web' ? 'Web' : 'Windows'} interface`) : ''
  const doc = (facts.documents[0] ? DOC[facts.documents[0]] : ANY_DOC)[locale]
  const setup = he ? `הכנה: ${env}${version}${iface}, כ${who}.` : `Setup: ${env}${version}${iface}, as ${who}.`

  const steps: string[] = []
  const p = facts.partial
  if (p) {
    steps.push(
      he
        ? `קח רשומה אחת שנכשלת ורשומה אחת שעוברת תקין (${p.failed} מתוך ${p.total} נכשלות), והרץ כל אחת לבד.`
        : `Take one record that fails and one that loads fine (${p.failed} of ${p.total} fail), and run each on its own.`,
    )
  }
  if (facts.errorHint) {
    steps.push(
      p
        ? he
          ? `השווה בין השתיים: מה שונה ב${facts.errorHint}?`
          : `Compare the two: what is different in their ${facts.errorHint}?`
        : he
          ? `בדוק את ${facts.errorHint} ברשומה שנכשלת והשווה לרשומה שעובדת.`
          : `Check the ${facts.errorHint} in the failing record and compare it with one that works.`,
    )
  }

  const area = categories
    .flatMap((c) => GUIDANCE[c].reproduce)
    .map((t) => t[locale].replaceAll('{doc}', doc))
    .filter((t) => !(p && COVERED_BY_PARTIAL.test(t)))
    .slice(0, MAX_AREA_STEPS)
  steps.push(...(area.length > 0 || steps.length > 0 ? area : [GENERIC_REPRODUCE[0][locale]]))

  // Checks at the end carry the most signal, so they are kept when area steps are trimmed.
  const checks: string[] = []
  const expected = facts.messages[0] ?? facts.codes[0]
  if (expected) checks.push(he ? `ודא שמתקבלת בדיוק ההודעה: "${expected}".` : `Confirm you get exactly: "${expected}".`)
  if (facts.scope === 'some' || facts.scope === 'one')
    checks.push(he ? 'חזור על אותם שלבים עם משתמש שאין לו את הבעיה, והשווה את ההגדרות שלו.' : 'Repeat the same steps as a user who does not have the problem, and compare their settings.')
  if (facts.afterUpgrade) {
    const to = facts.version ? (he ? ` ל-${facts.version}` : ` to ${facts.version}`) : ''
    checks.push(
      he
        ? `בדוק אם זה עבד לפני השדרוג${to}: ודא שה-CU העדכני הותקן וחפש את התחום הזה בהערות הגרסה.`
        : `Check whether it worked before the upgrade${to}: confirm the latest CU is installed and look for this area in the release notes.`,
    )
  }
  const lead = [...new Set(steps)].slice(0, Math.max(1, MAX_STEPS - checks.length))
  return { setup, steps: [...lead, ...checks].slice(0, MAX_STEPS) }
}
