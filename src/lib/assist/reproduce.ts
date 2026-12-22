import type { TaxonomyKey } from '@/lib/ai/schemas'
import { entriesFor, GENERIC_REPRODUCE, isCovered } from './guidance'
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
// Added after the ticket's own reproduce steps.
const MAX_EXTRA_STEPS = 3
// Area steps that a partial-failure step already covers.
const COVERED_BY_PARTIAL = /single failing line|לשורה הבודדת/

/**
 * `steps` stays a plain string list for the panel; `expected[i]` is what step i shows when the hypothesis
 * holds (null for generic area steps); `actual[i]` is what the ticket itself reports step i does today
 * (only on the last of the ticket's own steps, when it gives an actual result). All the same length.
 */
export type ReproducePlan = { setup: string; steps: string[]; expected: (string | null)[]; actual: (string | null)[] }

type Step = { text: string; expected: string | null; actual?: string | null }
const step = (text: string, expected: string | null = null): Step => ({ text, expected })
const toPlan = (setup: string, plan: Step[]): ReproducePlan => ({
  setup,
  steps: plan.map((s) => s.text),
  expected: plan.map((s) => s.expected),
  actual: plan.map((s) => s.actual ?? null),
})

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

  // The ticket already lists its reproduce steps: use them as written, then add only what they lack
  // (the comparison the failure shape calls for). The last step carries the ticket's own expected and
  // actual results, each under its own label: the actual result is what goes wrong, never "expected".
  if (facts.ticketSteps.length > 0) {
    const last = facts.ticketSteps.length - 1
    const own = facts.ticketSteps.map((t, i): Step => (i === last ? { text: t, expected: facts.expectedResult, actual: facts.actualResult } : step(t)))
    // A shape whose first step only repeats the failing action adds nothing to the ticket's own steps.
    const skip = facts.shape === 'client_crash' || facts.shape === 'performance' ? 1 : 0
    const extra = shapeSteps(facts, locale, doc, who).slice(skip, skip + MAX_EXTRA_STEPS)
    return toPlan(setup, [...own, ...extra])
  }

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

  const area = entriesFor(categories, facts)
    .flatMap((e) => e.reproduce)
    .filter((t) => !isCovered(t.askedFor, facts))
    .map((t) => step(t[locale].replaceAll('{doc}', doc)))
    .filter((t) => !(p && COVERED_BY_PARTIAL.test(t.text)))
    .slice(0, MAX_AREA_STEPS)
  steps.push(...(area.length > 0 || steps.length > 0 ? area : [step(GENERIC_REPRODUCE[0][locale])]))

  // Checks at the end carry the most signal, so they are kept when area steps are trimmed.
  const checks: Step[] = []
  const exact = facts.messages[0] ?? facts.codes[0]
  // An install failure's own steps already capture the exact warning.
  if (exact && facts.shape !== 'install_failure')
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
  return toPlan(setup, [...lead, ...checks].slice(0, MAX_STEPS))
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
    case 'client_crash':
      return he
        ? [
            step(`חזור על אותה פעולה (למשל אותו ייצוא מאותו מסך, עם אותו סינון) כ${who}, ורשום כמה שורות היו.`, 'Priority נסגרת עם אותה הודעה.'),
            step('נסה עם אותו משתמש בעמדה אחרת, ועם משתמש אחר באותה עמדה.', 'נסגר רק בעמדה הזו: המחשב (Office/Windows). נסגר רק למשתמש: ההגדרות שלו.'),
            step('רשום את גרסת ה-Office וה-Windows בעמדה, ואם הן 32 או 64 ביט.', 'גרסה או 32/64 ביט שונים מעמדה שעובדת.'),
            step('בחלון השגיאה לחץ "View problem details" והעתק את שם ה-Faulting module; בדוק גם ב-Event Viewer ← Windows Logs ← Application את השגיאה מאותה שעה.', 'שם הרכיב שקרס (למשל קובץ של Office) מצביע על הסיבה.'),
            step('נסה ייצוא קטן יותר (סנן לפחות שורות).', 'עובד עם פחות שורות: הגודל הוא הגורם. קורס גם כך: ה-Office או ההתקנה.'),
          ]
        : [
            step(`Repeat the same action (e.g. the same export from the same screen, same filter) as ${who}, and note how many rows it had.`, 'Priority closes with the same message.'),
            step('Try the same user on another workstation, and another user on the same workstation.', 'Crashes only on this workstation: the computer (Office/Windows). Only for this user: their settings.'),
            step('Note the Office and Windows versions on that workstation, and whether they are 32-bit or 64-bit.', 'A version or bitness that differs from a workstation that works.'),
            step('In the error window click "View problem details" and copy the faulting module; also check Event Viewer → Windows Logs → Application for the error at that time.', 'The module that crashed (e.g. an Office file) points at the cause.'),
            step('Try a smaller export (filter to fewer rows).', 'Works with fewer rows: size is the trigger. Crashes anyway: Office or the installation.'),
          ]
    case 'client_parity': {
      const standard = facts.reproducedOnStandard
      const he5 = [
        step('בצע את אותו תהליך בממשק Windows ובממשק ה-Web זה לצד זה, עם אותו משתמש ואותה חברה.', 'ב-Windows זה עובד; ב-Web זה שונה.'),
        step('רשום את השלב המדויק שבו ה-Web מתנהג אחרת: מסך, כפתור, ומה קורה.', 'שלב אחד מסוים שבו ה-Web שונה.'),
        step('בדוק בהערות הגרסה של הגרסה הזו אם יש מגבלה ידועה של ממשק ה-Web ביכולת הזו (יש לוודא).', 'מגבלה מתועדת, או שאין.'),
        ...(standard ? [] : [step('נסה בהתקנה סטנדרטית או בחברת הדגמה של אותה גרסה.', 'קורה גם שם: התנהגות של המוצר, לא הגדרה אצל הלקוח.')]),
        step(`${standard ? 'זה כבר שוחזר בהתקנה סטנדרטית: ' : 'אם זה קורה בהתקנה סטנדרטית, '}הכן פנייה ל-Priority: גרסה, שלבים מדויקים, תוצאה צפויה מול בפועל, והקלטה.`, 'פנייה מלאה שאפשר להעביר.'),
      ]
      const en5 = [
        step('Run the same flow in the Windows client and in the Web interface side by side, same user and company.', 'It works in Windows; in Web it differs.'),
        step('Write down the exact step where Web behaves differently: screen, button, and what happens.', 'One specific step where Web differs.'),
        step('Check this version’s release notes for a known Web-interface limitation of this feature (verify).', 'A documented limitation, or none.'),
        ...(standard ? [] : [step('Try it on a standard install or demo company of the same version.', 'It happens there too: product behaviour, not the customer’s setup.')]),
        step(`${standard ? 'It already reproduces on a standard install: prepare' : 'If it reproduces on a standard install, prepare'} an escalation to Priority: version, exact steps, expected vs actual, and a recording.`, 'A complete escalation ready to send.'),
      ]
      const list = he ? he5 : en5
      // Already reproduced on a standard install: the escalation comes right after the comparison.
      return standard ? [list[0], list[1], list[3], list[2]] : list
    }
    case 'install_failure': {
      const compare = facts.covered.includes('otherMachine')
      return he
        ? [
            step(
              'רשום את הדפדפן והגרסה המדויקים (edge://version או chrome://version) ומאיפה מתחילים את ההתקנה (חנות התוספים, קישור של Priority, קובץ).',
              'אפשר לחזור על ההתקנה בדיוק כמו אצל הלקוח.',
            ),
            step('התחל את ההתקנה והעתק את נוסח האזהרה או השגיאה המדויק (צילום של כל החלון).', 'מופיעה אותה אזהרה.'),
            step(
              'שאל את איש ה-IT אם הדפדפן מנוהל במדיניות ארגונית שחוסמת או מגבילה תוספים (edge://policy או chrome://policy).',
              'מדיניות שחוסמת תוספים מסבירה כשל בכל הדפדפנים.',
            ),
            step('נסה פעם אחת בפרופיל דפדפן חדש ונקי, בלי תוספים אחרים.', 'מותקן שם: משהו בפרופיל הרגיל חוסם. נכשל גם שם: הדפדפן או גרסת התוסף הם הסיבה.'),
            step(
              compare ? 'השווה לעמדה שבה זה עובד (למשל של השותף): גרסת דפדפן, גרסת התוסף, מדיניות.' : 'נסה במחשב אחר שבו זה עובד, והשווה: גרסת דפדפן, גרסת התוסף, מדיניות.',
              'ההבדל בין שני המחשבים הוא החשוד.',
            ),
          ]
        : [
            step(
              'Write down the exact browser and version (edge://version or chrome://version) and where the install is started from (extension store, a Priority link, a file).',
              'You can repeat the install exactly as the customer does.',
            ),
            step('Start the install and copy the exact warning or error text (a screenshot of the whole window).', 'The same warning appears.'),
            step(
              'Ask IT whether the browser is managed by a company policy that blocks or limits extensions (edge://policy or chrome://policy).',
              'A policy that blocks extensions explains a failure in every browser.',
            ),
            step('Try once in a fresh browser profile with no other extensions.', 'Installs there: something in the usual profile blocks it. Fails there too: the browser or the extension version is the cause.'),
            step(
              compare
                ? "Compare with a workstation where it works (e.g. the partner's): browser version, extension version, policies."
                : 'Try on another computer where it works, and compare: browser version, extension version, policies.',
              'The difference between the two machines is the suspect.',
            ),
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

