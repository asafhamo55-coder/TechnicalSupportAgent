import type { TaxonomyKey } from '@/lib/ai/schemas'

/**
 * The category list for browser components. Same values, same order as TAXONOMY in
 * '@/lib/ai/schemas', but without zod: importing that module from a client component put all of
 * zod (~85 kB) into the case page bundle. taxonomy.test.ts fails if the two lists ever differ.
 */
export const CLIENT_TAXONOMY = [
  'email',
  'printing',
  'privileges',
  'bpm',
  'interfaces',
  'installation',
  'database',
  'licensing',
  'performance',
  'upgrades',
  'login',
  'api',
  'tts',
  'backup',
  'tax_authority',
  'mobile',
  'web_interface',
  'reports',
  'hardware_cloud',
  'payments',
  'form_design',
  'procedures',
  'inventory',
  'invoicing',
  'browser_extension',
  'office_export',
  'other',
] as const satisfies readonly TaxonomyKey[]

export function isClientTaxonomyKey(v: string): v is TaxonomyKey {
  return (CLIENT_TAXONOMY as readonly string[]).includes(v)
}
