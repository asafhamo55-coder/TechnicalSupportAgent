export function openInClaudePrompt(caseId: string, locale: 'he' | 'en'): string {
  return locale === 'he'
    ? `אבחן את פניית התמיכה ${caseId} בעזרת המחבר Priority Support Agent: קרא ל-get_case ואז פעל לפי get_instructions.`
    : `Diagnose Priority support case ${caseId} using the Priority Support Agent connector: call get_case, then follow get_instructions.`
}

export function claudeUrl(caseId: string, locale: 'he' | 'en'): string {
  return `https://claude.ai/new?q=${encodeURIComponent(openInClaudePrompt(caseId, locale))}`
}
