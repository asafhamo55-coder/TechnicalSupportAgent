import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { KnowledgeInput } from '@/lib/knowledge/types'

/** Built-in playbooks shipped with the app (spec §7: Email only in v1). */
export const PLAYBOOKS = ['email'] as const
export type PlaybookName = (typeof PLAYBOOKS)[number]

const CATEGORY: Record<PlaybookName, string> = { email: 'Email' }

// Resolved from the project root; `next.config.ts` traces this folder into the Inngest route bundle.
export const PLAYBOOK_DIR = path.join(process.cwd(), 'src/lib/ai/playbooks')

export function readPlaybook(name: PlaybookName): Promise<string> {
  return readFile(path.join(PLAYBOOK_DIR, `${name}.md`), 'utf8')
}

export function playbookToKnowledge(name: PlaybookName, markdown: string): KnowledgeInput {
  const body = markdown
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*<!--[\s\S]*?-->\s*/, '')
    .trim()
  const title = /^#\s+(.+)$/m.exec(body)?.[1]?.trim() ?? `${CATEGORY[name]} playbook`
  return {
    sourceKey: 'playbook',
    externalId: name,
    sourceUrl: null,
    title,
    language: 'en',
    docType: 'playbook',
    trustTier: 'official',
    priorityVersions: [],
    interface: 'any',
    category: CATEGORY[name],
    publishedAt: null,
    updatedAt: null,
    body,
  }
}
