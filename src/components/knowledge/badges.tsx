import { BadgeCheck, BookOpen, Package, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { TrustTier } from '@/lib/knowledge/types'
import { trustLabel, type TrustLabel } from '@/lib/knowledge/trust-label'
import { isKnownSource } from '@/lib/knowledge/overview'
import { Badge, type BadgeProps } from '@/ui/components/Badge'

const TIER: Record<TrustLabel, { icon: LucideIcon; variant: NonNullable<BadgeProps['variant']> }> = {
  verified: { icon: BadgeCheck, variant: 'success' },
  official: { icon: BookOpen, variant: 'default' },
  vendor: { icon: Package, variant: 'neutral' },
  community: { icon: Users, variant: 'warning' },
  aiGuide: { icon: Sparkles, variant: 'ai' },
}

/**
 * How far to trust an item, with an icon so it is never colour alone. `sourceKey` refines the tier:
 * AI-compiled guides get their own "verify" label.
 */
export function TrustBadge({ tier, sourceKey }: { tier: TrustTier; sourceKey?: string | null }) {
  const t = useTranslations('library.trust')
  const label = trustLabel({ trustTier: tier, sourceKey })
  const { icon: Icon, variant } = TIER[label]
  return (
    <Badge variant={variant} size="md" icon={<Icon aria-hidden />}>
      {t(label)}
    </Badge>
  )
}

/** Where an item comes from: the friendly name for known sources, else the stored source name. */
export function SourceBadge({ sourceKey, name }: { sourceKey: string; name?: string }) {
  const t = useTranslations('knowledge.source')
  const label = isKnownSource(sourceKey) ? t(`${sourceKey}.name`) : (name ?? sourceKey)
  return (
    <Badge variant="outline" size="md" className="max-w-full">
      <span className="truncate">{label}</span>
    </Badge>
  )
}
