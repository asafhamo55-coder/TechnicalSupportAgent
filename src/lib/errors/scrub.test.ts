import { describe, expect, test, vi } from 'vitest'
import { cleanRef, dropSensitive, newErrorRef, scrubMessage, scrubRoute, toErrorRecord } from './scrub'
import { recordError } from './report'

describe('PII scrubbing', () => {
  test('quoted input, e-mails, ids, tokens, numbers and Hebrew ticket text are masked', () => {
    const m = scrubMessage(
      'Failed to parse "המשתמש לא מצליח להפיק חשבונית 12345" for dana@example.co.il id 3f2a1b4c-1111-2222-3333-444455556666 key sk-ant-abcdef1234567890 phone 052-555-1234',
    )
    expect(m).not.toMatch(/חשבונית|dana@|example|3f2a1b4c|sk-ant|555/)
    expect(m).toContain('[email]')
    expect(m).toContain('[id]')
    expect(m).toContain('[secret]')
    expect(m).toContain('[number]')
    expect(scrubMessage('שגיאה בהדפסת חשבונית ללקוח כהן')).toBe('[text]')
  })

  test('only the first line is kept (no stack), and the message is capped', () => {
    const err = new Error('boom')
    err.stack = 'Error: boom\n    at secret (/app/file.ts:1:1)'
    expect(scrubMessage(err)).toBe('boom')
    expect(scrubMessage('first line\n    at foo (bar.js:1:1)')).toBe('first line')
    expect(scrubMessage('x'.repeat(1000)).length).toBeLessThanOrEqual(300)
    expect(scrubMessage(undefined)).toBe('Unknown error')
  })

  test('routes lose their query string (search terms are ticket text) and ids', () => {
    expect(scrubRoute('/he/cases?q=חשבונית לא נשלחת')).toBe('/he/cases')
    expect(scrubRoute('https://x.app/en/cases/3f2a1b4c-1111-2222-3333-444455556666#top')).toBe('/en/cases/[id]')
    expect(scrubRoute('')).toBeNull()
  })

  test('fields named ticket/text/body (any depth) are dropped', () => {
    const out = dropSensitive({
      ticket: 'customer text',
      text: 'more',
      body: 'raw body',
      request: { body: 'x' },
      route: '/he',
      nested: { body: 'deep', keep: 'ok', list: [{ text: 'gone', n: 1 }] },
    })
    expect(out).toEqual({ route: '/he', nested: { keep: 'ok', list: [{ n: 1 }] } })
  })

  test('a stored record has exactly ref, message, route and source, whatever the input carries', () => {
    const input = { message: 'bad', route: '/en/cases?q=x', ref: 'abc123', source: 'client', ticket: 'secret', body: 'secret' } as const
    const rec = toErrorRecord(input)
    expect(Object.keys(rec).sort()).toEqual(['message', 'ref', 'route', 'source'])
    expect(rec).toEqual({ ref: 'abc123', message: 'bad', route: '/en/cases', source: 'client' })
  })

  test('refs: digests are kept, junk is replaced by a fresh short ref', () => {
    expect(cleanRef('1234567890')).toBe('1234567890')
    expect(cleanRef('<script>')).toMatch(/^E[A-Z2-9]{8}$/)
    expect(newErrorRef()).not.toBe(newErrorRef())
  })
})

describe('recordError', () => {
  test('inserts only the scrubbed record and never throws when storage fails', async () => {
    const insert = vi.fn(async () => ({ error: { code: '42P01' } }))
    const db = { from: vi.fn(() => ({ insert })) }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const rec = await recordError(
      { message: 'Failed "ticket text here"', route: '/he/cases/3f2a1b4c-1111-2222-3333-444455556666?q=x', ref: 'd1g3st', source: 'server' },
      { db: db as never, ownerId: 'owner-1' },
    )
    expect(db.from).toHaveBeenCalledWith('app_errors')
    expect(insert).toHaveBeenCalledWith({ ref: 'd1g3st', message: 'Failed "…"', route: '/he/cases/[id]', source: 'server', owner_id: 'owner-1' })
    expect(rec.ref).toBe('d1g3st')
    expect(spy.mock.calls.flat().join(' ')).not.toContain('ticket text')
    spy.mockRestore()
  })

  test('a throwing client is swallowed', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = {
      from: () => {
        throw new Error('down')
      },
    }
    await expect(recordError({ message: 'x', source: 'client' }, { db: db as never })).resolves.toMatchObject({ message: 'x' })
    spy.mockRestore()
  })
})
