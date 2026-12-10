import { expect, test } from 'vitest'
import { bestPassage } from './passage'

const CHUNK = `shows the results of the file parse. The form should show all properties. You can delete properties.
Transaction and reference dates must fall in an open fiscal period. If the transaction date is in a closed period, the line is rejected.
Use the -stackerr option to record errors per line.`

test('returns the sentences that answer the query, starting at a sentence boundary', () => {
  const p = bestPassage(CHUNK, 'journal entry import fails, error mentions transaction date')
  expect(p.startsWith('Transaction and reference dates')).toBe(true)
  expect(p).toContain('closed period')
  expect(p).not.toContain('shows the results')
})

test('falls back to the start of the text when nothing matches, at most maxChars', () => {
  expect(bestPassage(CHUNK, 'zzz qqq', 60).length).toBeLessThanOrEqual(61)
})
