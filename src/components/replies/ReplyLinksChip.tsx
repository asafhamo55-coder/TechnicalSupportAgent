'use client'

import { Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { linkHosts } from '@/lib/ai/reply-links'
import { Badge } from '@/ui/components/Badge'

/**
 * A reply that still contains a link (older diagnoses, or an official Priority page) shows where the
 * link points before it is copied to a customer.
 */
export function ReplyLinksChip({ text }: { text: string }) {
  const t = useTranslations('explain')
  const hosts = linkHosts(text)
  if (hosts.length === 0) return null
  return (
    <Badge variant="warning" size="md" icon={<Link2 aria-hidden />} className="max-w-full">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {t('replyLinks', { count: hosts.length })}{' '}
        <bdi dir="ltr" className="font-mono text-xs">
          {hosts.join(', ')}
        </bdi>
      </span>
    </Badge>
  )
}
