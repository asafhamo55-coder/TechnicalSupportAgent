import { expect, test } from 'vitest'
import { isAuthorizedCron } from './keepalive'

test('accepts only the bearer token matching CRON_SECRET', () => {
  expect(isAuthorizedCron('Bearer s3cret', 's3cret')).toBe(true)
  expect(isAuthorizedCron('Bearer wrong', 's3cret')).toBe(false)
  expect(isAuthorizedCron(null, 's3cret')).toBe(false)
})

test('stays closed when no secret is configured', () => {
  expect(isAuthorizedCron('Bearer ', undefined)).toBe(false)
  expect(isAuthorizedCron('Bearer undefined', undefined)).toBe(false)
})
