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

const MAX_STEPS = 6
const MAX_AREA_STEPS = 3

/** Concrete, numbered reproduce steps built from the detected area and what the ticket says. */
export function buildReproduce(categories: TaxonomyKey[], facts: TicketFacts, locale: Locale): string[] {
  const he = locale === 'he'
  const env = ENV[facts.deployment ?? 'unknown'][locale]
  const who = WHO[facts.scope === 'one' ? 'one' : facts.scope === 'some' ? 'some' : 'any'][locale]
  const version = facts.version ? (he ? ` בגרסה ${facts.version}` : ` on version ${facts.version}`) : ''
  const iface = facts.interface ? (he ? `, בממשק ${facts.interface === 'web' ? 'Web' : 'Windows'}` : `, in the ${facts.interface === 'web' ? 'Web' : 'Windows'} interface`) : ''
  const doc = (facts.documents[0] ? DOC[facts.documents[0]] : ANY_DOC)[locale]

  const steps: string[] = [he ? `עבוד ב${env}${version}${iface}, כ${who}.` : `Work in ${env}${version}${iface}, as ${who}.`]

  const area = categories.flatMap((c) => GUIDANCE[c].reproduce).slice(0, MAX_AREA_STEPS)
  const core = area.length > 0 ? area : [GENERIC_REPRODUCE[0]]
  steps.push(...core.map((t) => t[locale].replaceAll('{doc}', doc)))

  const expected = facts.messages[0] ?? facts.codes[0]
  if (expected) steps.push(he ? `ודא שמתקבלת בדיוק ההודעה: "${expected}".` : `Confirm you get exactly: "${expected}".`)
  if (facts.scope === 'some' || facts.scope === 'one')
    steps.push(he ? 'חזור על אותם שלבים עם משתמש שאין לו את הבעיה, והשווה את ההגדרות שלו.' : 'Repeat the same steps as a user who does not have the problem, and compare their settings.')
  if (facts.afterUpgrade) {
    const to = facts.version ? (he ? ` ל-${facts.version}` : ` to ${facts.version}`) : ''
    steps.push(
      he
        ? `בדוק אם זה עבד לפני השדרוג${to}: ודא שה-CU העדכני הותקן וחפש את התחום הזה בהערות הגרסה.`
        : `Check whether it worked before the upgrade${to}: confirm the latest CU is installed and look for this area in the release notes.`,
    )
  }
  return [...new Set(steps)].slice(0, MAX_STEPS)
}
