/**
 * The opening prompt for a new claude.ai chat on a case. It asks for the explained format: the reader is
 * not technical, so the diagnosis must say in plain words what is wrong, why, and how to fix it click by click.
 */
export function openInClaudePrompt(caseId: string, locale: 'he' | 'en', attachmentCount = 0): string {
  const images =
    attachmentCount <= 0
      ? []
      : locale === 'he'
        ? [`לפנייה מצורפים ${attachmentCount === 1 ? 'צילום מסך אחד' : `${attachmentCount} צילומי מסך`}: קרא ל-get_case_attachments ועבור על כל תמונה לפני האבחון.`]
        : [`The case has ${attachmentCount} attached screenshot${attachmentCount === 1 ? '' : 's'}: call get_case_attachments and look at every image before diagnosing.`]
  return locale === 'he'
    ? [
        `אבחן את פניית התמיכה ${caseId} בעזרת המחבר Priority Support Agent: קרא ל-get_case ואז פעל לפי get_instructions.`,
        ...images,
        'חפש קודם במאגר הידע (search_knowledge, find_similar_cases). אם אין בו מספיק, חפש ברשת בתיעוד הציבורי של Priority וצטט את הקישורים.',
        'אין לי רקע טכני: הסבר במילים פשוטות מה הבעיה ולמה היא קורית, תן לי צעדי תיקון ממוספרים ב-Priority (איזה מסך, תפריט ושדה, ומה אמור להופיע אחרי כל צעד), הסבר כל מונח, ונסח טיוטת תשובה ללקוח בשפת הפנייה.',
        'בסוף שמור הכול עם save_diagnosis.',
      ].join('\n')
    : [
        `Diagnose Priority support case ${caseId} using the Priority Support Agent connector: call get_case, then follow get_instructions.`,
        ...images,
        'Search the knowledge base first (search_knowledge, find_similar_cases). If it has little on this, search the web for public Priority documentation and cite the links.',
        "I'm not technical: explain in plain words what is wrong and why, give me numbered fix steps in Priority (which screen, menu and field, and what I should see after each step), explain any terms, and draft a reply to the customer in the ticket's language.",
        'Then save it all with save_diagnosis.',
      ].join('\n')
}

export function claudeUrl(caseId: string, locale: 'he' | 'en', attachmentCount = 0): string {
  return `https://claude.ai/new?q=${encodeURIComponent(openInClaudePrompt(caseId, locale, attachmentCount))}`
}
