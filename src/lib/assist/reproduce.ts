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

/**
 * `steps` stays a plain string list for the panel; `expected[i]` is what step i shows when the hypothesis
 * holds (null for generic area steps). Same length as `steps`.
 */
export type ReproducePlan = { setup: string; steps: string[]; expected: (string | null)[] }

type Step = { text: string; expected: string | null }
const step = (text: string, expected: string | null = null): Step => ({ text, expected })

/**
 * Reproduce plan for this ticket. The environment goes in `setup`; the first steps follow the failure
 * shape (research: "Failure shape decides the reproduce plan"): a minimal failing case plus a known-good
 * control, changing one thing at a time, each with its expected result. Area steps and checks follow.
 */
export function buildReproduce(categories: TaxonomyKey[], facts: TicketFacts, locale: Locale): ReproducePlan {
  const he = locale === 'he'
  const env = ENV[facts.deployment ?? 'unknown'][locale]
  const who = WHO[facts.scope === 'one' ? 'one' : facts.scope === 'some' ? 'some' : 'any'][locale]
  const version = facts.version ? (he ? ` בגרסה ${facts.version}` : ` on version ${facts.version}`) : ''
  const iface = facts.interface ? (he ? `, בממשק ${facts.interface === 'web' ? 'Web' : 'Windows'}` : `, in the ${facts.interface === 'web' ? 'Web' : 'Windows'} interface`) : ''
  const doc = (facts.documents[0] ? DOC[facts.documents[0]] : ANY_DOC)[locale]
  const setup = he ? `הכנה: ${env}${version}${iface}, כ${who}.` : `Setup: ${env}${version}${iface}, as ${who}.`

  const steps = shapeSteps(facts, locale, doc, who)
  const p = facts.shape === 'partial' ? facts.partial : null
  if (facts.errorHint && !p) {
    const h = facts.errorHint
    steps.push(
      he
        ? step(`בדוק את ${h} ברשומה שנכשלת והשווה לרשומה שעובדת.`, `${h} שונה בין שתי הרשומות.`)
        : step(`Check the ${h} in the failing record and compare it with one that works.`, `The ${h} differs between the two records.`),
    )
  }

  const area = categories
    .flatMap((c) => GUIDANCE[c].reproduce)
    .map((t) => step(t[locale].replaceAll('{doc}', doc)))
    .filter((t) => !(p && COVERED_BY_PARTIAL.test(t.text)))
    .slice(0, MAX_AREA_STEPS)
  steps.push(...(area.length > 0 || steps.length > 0 ? area : [step(GENERIC_REPRODUCE[0][locale])]))

  // Checks at the end carry the most signal, so they are kept when area steps are trimmed.
  const checks: Step[] = []
  const exact = facts.messages[0] ?? facts.codes[0]
  if (exact)
    checks.push(
      he
        ? step(`ודא שמתקבלת בדיוק ההודעה: "${exact}".`, 'אותה הודעה מופיעה, מילה במילה.')
        : step(`Confirm you get exactly: "${exact}".`, 'The same message appears, word for word.'),
    )
  if ((facts.scope === 'some' || facts.scope === 'one') && facts.shape !== 'single_user')
    checks.push(
      he
        ? step('חזור על אותם שלבים עם משתמש שאין לו את הבעיה, והשווה את ההגדרות שלו.', 'אצלו זה עובד; ההבדל בהגדרות הוא החשוד.')
        : step('Repeat the same steps as a user who does not have the problem, and compare their settings.', 'It works for them; the settings that differ are the suspects.'),
    )
  if (facts.afterUpgrade) {
    const to = facts.version ? (he ? ` ל-${facts.version}` : ` to ${facts.version}`) : ''
    checks.push(
      he
        ? step(`בדוק אם זה עבד לפני השדרוג${to}: ודא שה-CU העדכני הותקן וחפש את התחום הזה בהערות הגרסה.`, 'או CU חסר, או שינוי מתועד בתחום הזה.')
        : step(`Check whether it worked before the upgrade${to}: confirm the latest CU is installed and look for this area in the release notes.`, 'Either a missing CU or a documented change in this area.'),
    )
  }
  const seen = new Set<string>()
  const lead = steps.filter((s) => !seen.has(s.text) && seen.add(s.text)).slice(0, Math.max(1, MAX_STEPS - checks.length))
  const plan = [...lead, ...checks].slice(0, MAX_STEPS)
  return { setup, steps: plan.map((s) => s.text), expected: plan.map((s) => s.expected) }
}

/** The steps that the failure shape calls for (research table), each with its expected result. */
function shapeSteps(facts: TicketFacts, locale: Locale, doc: string, who: string): Step[] {
  const he = locale === 'he'
  const p = facts.partial
  const h = facts.errorHint
  switch (facts.shape) {
    case 'partial': {
      if (!p) return []
      const build = he
        ? step(
            `בנה קובץ של 2 רשומות: רשומה אחת שנכשלת ורשומה אחת שנטענת תקין כביקורת (${p.failed} מתוך ${p.total} נכשלות). טען אותו.`,
            'הרשומה שנכשלת נכשלת באותה שגיאה; רשומת הביקורת נטענת.',
          )
        : step(
            `Build a 2-record file: one record that fails and one that loads fine as a control (${p.failed} of ${p.total} fail). Load it.`,
            'The failing record fails with the same error; the control record loads.',
          )
      const swapOthers = he
        ? step(`${h ? 'אם עדיין נכשלת, העתק את שאר' : 'העתק את'} השדות מרשומת הביקורת לרשומה שנכשלת אחד-אחד, וטען אחרי כל החלפה.`, 'השדה שהחלפתו גורמת לטעינה תקינה הוא הסיבה.')
        : step(`${h ? "If it still fails, copy the control's other" : "Copy the control's"} fields onto the failing record one at a time, loading after each.`, 'The field whose swap makes it load is the cause.')
      if (!h) return [build, swapOthers]
      const swapHint = he
        ? step(`העתק את ${h} מרשומת הביקורת לרשומה שנכשלת וטען שוב.`, `אם עכשיו היא נטענת, הסיבה היא ${h}.`)
        : step(`Copy the ${h} from the control record onto the failing one and load again.`, `If it now loads, the cause is the ${h}.`)
      return [build, swapHint, swapOthers]
    }
    case 'total_after_change': {
      const since = facts.since ? (he ? ` (בפנייה: "${facts.since}")` : ` (the ticket says "${facts.since}")`) : ''
      return he
        ? [
            step(
              `קבע מתי זה עבד לאחרונה${since}, ורשום מה השתנה מאז: הגדרות, גרסה או CU, פרטי התחברות או סיסמאות, תקופה פתוחה/סגורה, תאריך המערכת.`,
              'שינוי אחד מתאים לזמן שבו זה הפסיק לעבוד.',
            ),
            step(`בסביבת הבדיקות, בטל או עקוף את השינוי הזה וחזור על הפעולה עם ${doc}.`, 'זה עובד שוב: השינוי הזה הוא הסיבה.'),
          ]
        : [
            step(
              `Pin down when it last worked${since}, and list what changed since then: configuration, version or CU, credentials or passwords, open/closed period, system date.`,
              'One change lines up with the time it stopped working.',
            ),
            step(`In the test environment, undo or bypass that one change and repeat the action with ${doc}.`, 'It works again: that change is the cause.'),
          ]
    }
    case 'single_user':
      return he
        ? [
            step(`בצע את אותה פעולה עם ${doc} כ${who} וגם כמשתמש שאין לו את הבעיה, זה לצד זה.`, 'זה נכשל רק אצל המשתמש הנפגע; המשתמש התקין מצליח.'),
            step(
              'העתק מהמשתמש התקין את ההרשאות וההגדרות אחת-אחת (קבוצת הרשאות, הרשאות נתונים, הגדרות דואר ומדפסת), וחזור על הפעולה אחרי כל אחת.',
              'ההגדרה שהעתקתה פותרת את הבעיה היא הסיבה.',
            ),
          ]
        : [
            step(`Do the same action with ${doc} as ${who} and as a user who does not have the problem, side by side.`, 'It fails only for the affected user; the known-good user succeeds.'),
            step(
              "Copy the known-good user's privileges and settings onto the affected user one at a time (privilege group, data privileges, mail and printer settings), repeating after each.",
              'The setting whose copy fixes it is the cause.',
            ),
          ]
    case 'intermittent':
      return he
        ? [
            step('אסוף את הזמנים המדויקים שבהם זה נכשל ושבהם זה עבד (לפחות שלושה מכל סוג).', 'רשימת זמני כשל להשוואה.'),
            step('השווה את הזמנים למשימות מתוזמנות (TTS), למעבר תקופה או חודש, לגיבויים ולשעות עומס.', 'הכשלים מתלכדים עם אחד מהם.'),
            step(`חזור על הפעולה עם ${doc} בזמן התואם ובזמן שקט.`, 'זה נכשל בזמן התואם ועובד בזמן השקט.'),
          ]
        : [
            step('Collect the exact times it failed and times it worked (at least three of each).', 'A list of failure times to compare.'),
            step('Compare those times with scheduled jobs (TTS), period or month rollover, backups and peak load hours.', 'The failures line up with one of them.'),
            step(`Repeat the action with ${doc} at a matching time and at a quiet time.`, 'It fails at the matching time and works at the quiet time.'),
          ]
    case 'performance':
      return he
        ? [
            step(`הרץ אותו כ${who} עם אותם פרמטרים ומדוד את הזמן.`, 'זה לוקח בערך כמו שדווח.'),
            step(
              'הרץ את אותה שאילתה שוב עם טווח צר יותר (למשל חודש אחד במקום כל השנים) ומדוד את הזמן.',
              'מהיר בהרבה: הטווח או כמות הנתונים הם הסיבה. עדיין איטי: בדוק את השאילתה, האינדקסים או השרת.',
            ),
          ]
        : [
            step(`Run it as ${who} with the same parameters and time it.`, 'It takes about as long as reported.'),
            step(
              'Run the same query again with a narrower range (for example one month instead of all years) and time it.',
              'Much faster: the range or data volume is the cause. Still slow: look at the query, indexes or the server.',
            ),
          ]
    default:
      return []
  }
}

