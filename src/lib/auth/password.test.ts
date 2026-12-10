import { expect, test } from 'vitest'
import { NewPassword } from './password'

test('new password must be at least 10 characters and match the confirmation', () => {
  expect(NewPassword.safeParse({ password: 'short', confirm: 'short' }).success).toBe(false)
  expect(NewPassword.safeParse({ password: 'long-enough-1', confirm: 'different-1' }).success).toBe(false)
  expect(NewPassword.safeParse({ password: 'long-enough-1', confirm: 'long-enough-1' }).success).toBe(true)
})

test('mismatch is reported on the confirm field', () => {
  const r = NewPassword.safeParse({ password: 'long-enough-1', confirm: 'different-1' })
  expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.'))).toEqual(['confirm'])
})
