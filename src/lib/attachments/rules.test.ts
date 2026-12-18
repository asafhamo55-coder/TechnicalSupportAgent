import { describe, expect, test } from 'vitest'
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_CASE,
  attachmentPath,
  checkAttachment,
  cleanFilename,
  isOwnedCasePath,
  partitionAttachments,
  scaledSize,
} from './rules'

const OWNER = '11111111-1111-4111-8111-111111111111'
const CASE = '22222222-2222-4222-8222-222222222222'
const ID = '33333333-3333-4333-8333-333333333333'
const file = (type: string, size = 1000, name = 'a') => ({ type, size, name })

describe('checkAttachment', () => {
  test('accepts png, jpeg, webp and gif', () => {
    for (const t of ['image/png', 'image/jpeg', 'image/webp', 'image/gif']) expect(checkAttachment(file(t))).toBeNull()
  })

  test('rejects other types, including svg and pdf', () => {
    for (const t of ['image/svg+xml', 'application/pdf', 'image/heic', '']) expect(checkAttachment(file(t))).toBe('type')
  })

  test('rejects empty files and files over 5 MB', () => {
    expect(checkAttachment(file('image/png', MAX_ATTACHMENT_BYTES))).toBeNull()
    expect(checkAttachment(file('image/png', MAX_ATTACHMENT_BYTES + 1))).toBe('size')
    expect(checkAttachment(file('image/png', 0))).toBe('size')
  })
})

describe('partitionAttachments', () => {
  test('caps a case at 8 images, counting the ones it already has', () => {
    const picked = Array.from({ length: 4 }, (_, i) => file('image/png', 10, `f${i}`))
    const { accepted, rejected } = partitionAttachments(6, picked)
    expect(accepted.map((f) => f.name)).toEqual(['f0', 'f1'])
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([
      ['f2', 'count'],
      ['f3', 'count'],
    ])
  })

  test('a rejected file does not use up a slot', () => {
    const { accepted, rejected } = partitionAttachments(MAX_ATTACHMENTS_PER_CASE - 1, [file('text/plain'), file('image/png', 10, 'ok')])
    expect(accepted.map((f) => f.name)).toEqual(['ok'])
    expect(rejected[0].reason).toBe('type')
  })
})

describe('scaledSize', () => {
  test('scales the long edge down to 2000 keeping the aspect ratio', () => {
    expect(scaledSize(4000, 2000)).toEqual({ width: 2000, height: 1000 })
    expect(scaledSize(1500, 3000)).toEqual({ width: 1000, height: 2000 })
  })

  test('leaves images that already fit', () => {
    expect(scaledSize(2000, 1200)).toBeNull()
    expect(scaledSize(800, 600)).toBeNull()
  })
})

describe('attachment paths', () => {
  test('are prefixed with the owner id, then the case id', () => {
    expect(attachmentPath(OWNER, CASE, ID, 'image/png')).toBe(`${OWNER}/${CASE}/${ID}.png`)
    expect(attachmentPath(OWNER, CASE, ID, 'image/jpeg')).toBe(`${OWNER}/${CASE}/${ID}.jpg`)
  })

  test('refuse anything that is not a uuid (no path traversal)', () => {
    expect(() => attachmentPath('../x', CASE, ID, 'image/png')).toThrow()
    expect(() => attachmentPath(OWNER, `${CASE}/..`, ID, 'image/png')).toThrow()
    expect(() => attachmentPath(OWNER, CASE, 'a/b', 'image/png')).toThrow()
  })

  test('ownership check accepts only the owner/case folder', () => {
    const p = attachmentPath(OWNER, CASE, ID, 'image/webp')
    expect(isOwnedCasePath(p, OWNER, CASE)).toBe(true)
    expect(isOwnedCasePath(p, ID, CASE)).toBe(false)
    expect(isOwnedCasePath(p, OWNER, ID)).toBe(false)
    expect(isOwnedCasePath(`${OWNER}/${CASE}/../${ID}.png`, OWNER, CASE)).toBe(false)
    expect(isOwnedCasePath(`${OWNER}/${CASE}/${ID}.svg`, OWNER, CASE)).toBe(false)
  })
})

test('cleanFilename drops folders and control characters', () => {
  expect(cleanFilename('C:\\Users\\me\\error.png')).toBe('error.png')
  expect(cleanFilename('a\u0000b.png')).toBe('ab.png')
  expect(cleanFilename('')).toBe('screenshot')
  expect(cleanFilename('x'.repeat(300))).toHaveLength(120)
})
