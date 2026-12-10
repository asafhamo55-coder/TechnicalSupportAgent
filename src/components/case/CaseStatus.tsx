import { getTranslations } from 'next-intl/server'
import { StatusBadge } from '@/ui/components/StatusBadge'

const TONES = { open: 'info', diagnosing: 'ai', resolved: 'success', unresolved: 'warning' } as const

export async function CaseStatus({ status }: { status: keyof typeof TONES }) {
  const t = await getTranslations('caseView.status')
  return <StatusBadge status={status} tones={TONES} labels={{ [status]: t(status) }} />
}
