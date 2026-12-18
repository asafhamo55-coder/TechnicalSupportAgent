import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
vi.mock('@/lib/supabase/server', () => ({ createServerClient: async () => ({ auth: { getUser } }) }))

const repo = vi.hoisted(() => ({
  countAttachments: vi.fn(),
  createUploadTicket: vi.fn(),
  removeObject: vi.fn(),
  insertAttachmentRow: vi.fn(),
  attachmentViews: vi.fn(),
  listAttachmentRows: vi.fn(),
  getAttachmentRow: vi.fn(),
  deleteAttachment: vi.fn(),
}))
vi.mock('./repo', () => repo)

import {
  confirmAttachmentAction,
  listAttachmentsAction,
  prepareAttachmentUploadAction,
  removeAttachmentAction,
} from './actions'

const OWNER = '11111111-1111-4111-8111-111111111111'
const CASE = '22222222-2222-4222-8222-222222222222'
const ATT = '33333333-3333-4333-8333-333333333333'
const meta = { caseId: CASE, mime: 'image/png', size: 1000, filename: 'a.png' }
const path = `${OWNER}/${CASE}/${ATT}.png`

beforeEach(() => {
  vi.stubEnv('ALLOWED_EMAIL', 'me@example.com')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const f of Object.values(repo)) f.mockReset()
  getUser.mockResolvedValue({ data: { user: { id: OWNER, email: 'me@example.com' } } })
  repo.countAttachments.mockResolvedValue(0)
  repo.createUploadTicket.mockResolvedValue({ path, token: 't' })
})

const AUTH = { ok: false, error: 'auth', signedOut: true }
const FAILED = { ok: false, error: 'failed' }

const actions = [
  ['prepare', () => prepareAttachmentUploadAction(meta)],
  ['confirm', () => confirmAttachmentAction({ ...meta, path })],
  ['list', () => listAttachmentsAction(CASE)],
  ['remove', () => removeAttachmentAction(ATT)],
] as const

describe.each(actions)('%s', (_name, run) => {
  it('returns auth when signed out', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    expect(await run()).toEqual(AUTH)
  })
  it('returns auth (does not throw) for a user who is not allowed', async () => {
    getUser.mockResolvedValue({ data: { user: { id: OWNER, email: 'other@example.com' } } })
    expect(await run()).toEqual(AUTH)
  })
  it('returns failed (does not reject) when the session lookup throws', async () => {
    getUser.mockRejectedValue(new Error('boom'))
    expect(await run()).toEqual(FAILED)
  })
})

describe('invalid input never throws and names the field', () => {
  it('list with a bad id', async () => {
    expect(await listAttachmentsAction('nope')).toEqual({ ok: false, error: 'invalid', fields: ['caseId'] })
    expect(repo.listAttachmentRows).not.toHaveBeenCalled()
  })
  it('remove with a bad id', async () => {
    expect(await removeAttachmentAction(42)).toEqual({ ok: false, error: 'invalid', fields: ['attachmentId'] })
  })
  it('prepare reports a bad caseId as caseId, not mime', async () => {
    expect(await prepareAttachmentUploadAction({ ...meta, caseId: 'x' })).toEqual({ ok: false, error: 'invalid', fields: ['caseId'] })
  })
  it('prepare reports a long filename as filename', async () => {
    expect(await prepareAttachmentUploadAction({ ...meta, filename: 'a'.repeat(501) })).toEqual({
      ok: false,
      error: 'invalid',
      fields: ['filename'],
    })
  })
  it('prepare reports a wrong type as mime and an oversize file as size', async () => {
    expect(await prepareAttachmentUploadAction({ ...meta, mime: 'text/plain' })).toMatchObject({ fields: ['mime'] })
    expect(await prepareAttachmentUploadAction({ ...meta, size: 6 * 1024 * 1024 })).toMatchObject({ fields: ['size'] })
    expect(repo.countAttachments).not.toHaveBeenCalled()
  })
  it('confirm rejects a path outside the owner/case folder', async () => {
    expect(await confirmAttachmentAction({ ...meta, path: `someone/${CASE}/x.png` })).toEqual({
      ok: false,
      error: 'invalid',
      fields: ['path'],
    })
    expect(repo.insertAttachmentRow).not.toHaveBeenCalled()
  })
})

describe('outcomes', () => {
  it('prepare returns the ticket', async () => {
    expect(await prepareAttachmentUploadAction(meta)).toEqual({ ok: true, path, token: 't' })
  })
  it('prepare and confirm report a full case as count', async () => {
    repo.countAttachments.mockResolvedValue(8)
    expect(await prepareAttachmentUploadAction(meta)).toEqual({ ok: false, error: 'invalid', fields: ['count'] })
    expect(await confirmAttachmentAction({ ...meta, path })).toEqual({ ok: false, error: 'invalid', fields: ['count'] })
    expect(repo.removeObject).toHaveBeenCalledWith(expect.anything(), path)
  })
  it('confirm returns the attachment', async () => {
    const view = { id: ATT, filename: 'a.png', mime: 'image/png', width: null, height: null, url: 'u' }
    repo.insertAttachmentRow.mockResolvedValue({ id: ATT })
    repo.attachmentViews.mockResolvedValue([view])
    expect(await confirmAttachmentAction({ ...meta, path })).toEqual({ ok: true, attachment: view })
  })
  it('list returns the attachments', async () => {
    repo.listAttachmentRows.mockResolvedValue([])
    repo.attachmentViews.mockResolvedValue([])
    expect(await listAttachmentsAction(CASE)).toEqual({ ok: true, attachments: [] })
  })
  it('remove returns notFound for a missing or foreign row', async () => {
    repo.getAttachmentRow.mockResolvedValue(null)
    expect(await removeAttachmentAction(ATT)).toEqual({ ok: false, error: 'notFound' })
    repo.getAttachmentRow.mockResolvedValue({ id: ATT, case_id: CASE, storage_path: `other/${CASE}/x.png` })
    expect(await removeAttachmentAction(ATT)).toEqual({ ok: false, error: 'notFound' })
    expect(repo.deleteAttachment).not.toHaveBeenCalled()
  })
  it('remove deletes an owned row', async () => {
    repo.getAttachmentRow.mockResolvedValue({ id: ATT, case_id: CASE, storage_path: path })
    expect(await removeAttachmentAction(ATT)).toEqual({ ok: true })
  })
  it('a repo error becomes failed and is logged', async () => {
    repo.deleteAttachment.mockRejectedValue(new Error('db down'))
    repo.getAttachmentRow.mockResolvedValue({ id: ATT, case_id: CASE, storage_path: path })
    expect(await removeAttachmentAction(ATT)).toEqual(FAILED)
    expect(console.error).toHaveBeenCalled()
  })
})
