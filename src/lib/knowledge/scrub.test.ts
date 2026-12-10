import { expect, test } from 'vitest'
import { scrub } from './scrub'

test('masks contact data, keeps error codes and versions', () => {
  const s = scrub('Call 052-1234567 or +972 52 123 4567, mail dana@corp.co.il. Error 535 5.7.3 and 80040e14 on v25.1, ORA-28000, host 10.0.0.12')
  expect(s).not.toMatch(/dana@|052-1234567|123 4567|10\.0\.0\.12/)
  expect(s).toContain('535 5.7.3'); expect(s).toContain('80040e14'); expect(s).toContain('ORA-28000'); expect(s).toContain('25.1')
})

test('uses the documented placeholders', () => {
  expect(scrub('a@b.co')).toBe('[email]')
  expect(scrub('host 192.168.1.20 down')).toBe('host [ip] down')
  expect(scrub('tel 0521234567.')).toBe('tel [phone].')
  expect(scrub('office 03-1234567')).toBe('office [phone]')
  expect(scrub('+972-52-123-4567')).toBe('[phone]')
  expect(scrub('call +972 (52) 123-4567 now')).toBe('call [phone] now')
  expect(scrub('host 10.0.0.12.')).toBe('host [ip].')
  expect(scrub('build 1.2.3.4.5')).toBe('build 1.2.3.4.5')
})

test('leaves short numbers, codes and versions alone', () => {
  const text = 'Version 23.0.12, error 0x80040E14, port 587, SO2312345678, 2024'
  expect(scrub(text)).toBe(text)
})

test('keeps Hebrew text and line breaks', () => {
  const text = 'שגיאה בשליחת מייל\nנא לבדוק 535 5.7.3'
  expect(scrub(text)).toBe(text)
})
