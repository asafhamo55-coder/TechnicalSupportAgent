# Writing to customers: style guide

Every message to a customer affects CSAT. A B2B customer who reads the message once should know four
things: that we understood them, what is going on, exactly what to do (or that nothing is needed), and
when they will hear from us.

The rules below are also in code (`src/lib/replies/style.ts`). The templates
(`src/lib/replies/templates.ts`), the "Before you send" checklist (`src/lib/replies/checklist.ts`) and
Claude's instructions for `explain.customerReply` / `customerReplyAlt` (`src/lib/ai/prompt.ts`) all follow
them.

## Language

Write in the **customer's language**, the language of the ticket, not the language of the app. The
composer picks it from the ticket text; switch with the עברית / English toggle.

## The shape of a good message

1. **Greeting.** Use the first name when you have it: "Hi Dana," / "שלום דנה,". Otherwise "Hello," / "שלום,".
2. **Acknowledge the issue in their words, in one line.** "Thank you for contacting us about designing
   screens." / "תודה על הפנייה בנושא עיצוב מסכים."
3. **One plain sentence on what is going on.** No jargon. If a Priority term is needed, explain it in a
   few words ("privilege group, the set of permissions shared by several users").
4. **Numbered, short action steps.** One action per step: what to click, then what they should see.
5. **What we are doing, and when they will hear back.** "We'll get back to you within one business day."
   / "נחזור אליכם בתוך יום עבודה אחד."
6. **Honest expectations.** No over-promising, no blame. A hypothesis is "most likely", never "the
   cause is", until it is confirmed.
7. **Questions, when information is missing:** one clear question per numbered line, at most 4. Ask
   for a screenshot or file when that answers several questions at once. Never ask what the ticket
   already says.
8. **Close** with an offer to help and a confident sign-off: "I'm happy to help with anything else. Best
   regards," / "אשמח לעזור בכל שאלה נוספת. בברכה,".

Keep it to about **150 words**, in short paragraphs. Fix steps may run a little longer. The checklist shows
when a message runs over.

## Avoid

- Apologising more than once, and chains of "unfortunately" / "לצערנו".
- Walls of text.
- Internal notes, case ids, knowledge-base ids, source names, or another team's name.
- Presenting a guess as a fact.
- Blaming the customer ("you configured it wrong") or anyone else.
- Leftover placeholders such as `[Write the first step]`.

## Hebrew

- Natural Israeli business Hebrew: polite, not stiff. "נשמח אם תוכלו…", not "הנך מתבקש…".
- Address the customer in the plural or gender-neutrally: "אתם", "תוכלו", "אצלכם".
- No machine-translation feel. Write the sentence the way a person would say it on the phone.
- Keep Priority screen and field names exactly as they appear in the system, in quotes.

## English

Plain, friendly and professional. Short sentences. Contractions are fine ("we'll", "here's").

## Message types in the composer

| Type | When | What it contains |
| --- | --- | --- |
| Got it + questions / קיבלנו + שאלות | First reply | Thanks, the issue, up to 4 numbered questions, what we will check and when |
| Status update / עדכון סטטוס | Still working on it | What we are checking now, when the next update comes, "nothing you need to do" |
| Here's the fix / הפתרון | Cause found | Claude's reply in this language when there is one; otherwise the cause (honestly worded), numbered steps with what to expect, how to know it worked, what to send if it still fails |
| Closing / סגירה | Should be solved | How to check, a request to confirm, and a 3-business-day window before the ticket closes, with a reminder that they can reopen it by replying |

## "Before you send" checklist

Simple rules, shown beside the message:

- **Names the issue.** The topic appears, or an "about / בנושא" phrase.
- **Clear next step.** Numbered steps, a question or a request, or "nothing you need to do".
- **Says when.** A time phrase: today, within one business day, בתוך יום עבודה…
- **150 words or less.**
- **No [placeholders] left.**
- **At most one apology.**
- **Sources included** (shown when official sources exist for the answer).

## Sources ("where does this answer come from?")

Customers often ask for the source. The composer's **Add sources / הוסף מקורות** toggle (on by default
for "Here's the fix") adds a short block before the sign-off:

```
Sources:
- Users and privileges (SOP) — v23.1 — https://cdn.priority-software.com/…/users.pdf#page=12
```

- Only **official Priority material** goes to a customer: the Developer Portal, SOP guides, release
  notes, priority-software.com pages and Priority's YouTube channel, on official Priority hosts.
- Each line is: title — version or date when known — link (SOP PDFs open on the cited page).
- Never quote community posts, partner sites, AI-compiled guides or our own verified fixes to a
  customer. The "Where this answer comes from / מאיפה התשובה" panel lists them for you, labelled.
- A step with no source at all is flagged in the panel as Claude's reasoning: verify it before sending.

## Privacy

The customer's first name is typed into the composer only. It stays in the browser tab and is never
saved to the database or sent to Claude.

## Example (Hebrew, "Got it + questions")

```
שלום דנה,

תודה על הפנייה בנושא עיצוב מסכים. אנחנו כבר בודקים את הנושא.

כדי לאתר את הסיבה מהר יותר, נשמח לכמה פרטים:
1. באיזה מסך, ומה בדיוק אתם רוצים לשנות בו (להזיז, להסתיר או להוסיף שדה)?
2. מה קורה כשמנסים: אפשרות העיצוב לא מופיעה, אפורה, או שמופיעה הודעה?

ברגע שנקבל אותם, נבדוק את הרשאות העיצוב של המשתמש והגדרות המסך ונחזור אליכם בתוך יום עבודה אחד.

אשמח לעזור בכל שאלה נוספת.

בברכה,
```

## Example (English, "Status update")

```
Hi Dana,

A quick update about designing screens: we're still working on it.
Right now we're checking the user's design privileges and the screen's settings.

We'll update you within one business day, or sooner if we find the cause earlier. There's nothing you need to do in the meantime.

I'm happy to help with anything else.

Best regards,
```
