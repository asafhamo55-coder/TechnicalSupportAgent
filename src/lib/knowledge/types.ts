export type TrustTier = 'verified' | 'official' | 'vendor' | 'community'

export type DocType =
  | 'faq'
  | 'sop'
  | 'release_note'
  | 'dev_doc'
  | 'community'
  | 'verified_fix'
  | 'user_saved'
  | 'vendor_doc'
  | 'playbook'

export type KnowledgeInput = {
  sourceKey: string
  externalId: string
  sourceUrl: string | null
  title: string
  language: 'he' | 'en'
  docType: DocType
  trustTier: TrustTier
  priorityVersions: string[]
  interface: 'web' | 'windows' | 'cloud' | 'any'
  category: string | null
  publishedAt: string | null
  updatedAt: string | null
  body: string
  caseId?: string
}
