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

/** One ranked chunk from a single retrieval list (vector or keyword). rank is 1-based. */
export type Hit = {
  chunkId: string
  itemId: string
  trustTier: TrustTier
  priorityVersions: string[]
  rank: number
}

export type RetrievedItem = {
  itemId: string
  title: string
  sourceUrl: string | null
  trustTier: TrustTier
  docType: DocType
  updatedAt: string | null
  priorityVersions: string[]
  snippet: string
  /** The single sentence inside `snippet` that best answers the query (shown highlighted). */
  highlight?: string
  caseId: string | null
}
