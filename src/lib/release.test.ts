import { expect, test } from 'vitest'
import { formatReleaseDate, releaseInfo } from './release'

test('reads version, date and commit from the build env', () => {
  const r = releaseInfo({
    NEXT_PUBLIC_APP_VERSION: '0.2.0',
    NEXT_PUBLIC_APP_RELEASED_AT: '2026-12-17T20:00:00.000Z',
    NEXT_PUBLIC_APP_COMMIT: 'abc1234',
  })
  expect(r.version).toBe('0.2.0')
  expect(r.commit).toBe('abc1234')
  expect(r.releasedAt?.toISOString()).toBe('2026-12-17T20:00:00.000Z')
})

test('missing or broken values fall back safely', () => {
  expect(releaseInfo({})).toEqual({ version: '0.0.0', releasedAt: null, commit: '' })
  expect(releaseInfo({ NEXT_PUBLIC_APP_RELEASED_AT: 'nope' }).releasedAt).toBeNull()
})

test('dates are day-first in Israel time in both languages', () => {
  // 23:30 UTC is already the next day in Jerusalem.
  const d = new Date('2026-12-17T23:30:00.000Z')
  expect(formatReleaseDate(d, 'en')).toBe('18.12.2026')
  expect(formatReleaseDate(d, 'he')).toBe('18.12.2026')
})
