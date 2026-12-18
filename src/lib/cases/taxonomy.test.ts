import { expect, test } from 'vitest'
import { TAXONOMY } from '@/lib/ai/schemas'
import { CLIENT_TAXONOMY, isClientTaxonomyKey } from './taxonomy'

test('the zod-free client taxonomy matches the schema taxonomy exactly (values and order)', () => {
  expect([...CLIENT_TAXONOMY]).toEqual([...TAXONOMY])
  expect(isClientTaxonomyKey('email')).toBe(true)
  expect(isClientTaxonomyKey('nope')).toBe(false)
})
